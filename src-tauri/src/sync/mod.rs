//! Sending and receiving between the local copy and the Nextcloud (docs/03).

// Some fields only tests read.
#![allow(dead_code)]

pub mod download;
pub mod push;

use tokio::sync::{Mutex, Notify};

use crate::store::LocalCopy;
use download::{DownloadError, Progress, Summary, download_all};
use push::{RemoteFolder, send_pending};

/// The local copy of this run. Reading needs no lock, since every write is
/// atomic: the list and the notes open while a download runs. What changes the
/// copy goes through `change` or `erase`.
pub struct SharedCopy {
    copy: LocalCopy,
    /// Who is writing in the copy.
    changing: Mutex<()>,
    /// One exchange with the Nextcloud at a time.
    exchanging: Mutex<()>,
    /// Asks a download to let go of the copy.
    interrupt: Notify,
}

impl SharedCopy {
    pub fn new(copy: LocalCopy) -> Self {
        Self {
            copy,
            changing: Mutex::new(()),
            exchanging: Mutex::new(()),
            interrupt: Notify::new(),
        }
    }

    /// For reading.
    pub fn copy(&self) -> &LocalCopy {
        &self.copy
    }

    /// A change the user made, at once: a download in progress stops, and
    /// starts again after the change was sent.
    pub async fn change<T>(&self, change: impl FnOnce(&LocalCopy) -> T) -> T {
        let _changing = match self.changing.try_lock() {
            Ok(guard) => guard,
            Err(_) => {
                self.interrupt.notify_one();
                self.changing.lock().await
            }
        };
        change(&self.copy)
    }

    /// Erases the copy once no exchange is running, so that none brings the
    /// notes back.
    pub async fn erase(&self) -> std::io::Result<()> {
        let _exchanging = self.exchanging.lock().await;
        let _changing = self.changing.lock().await;
        self.copy.erase()
    }

    /// Sends what is pending and nothing else.
    pub async fn send(
        &self,
        remote: &impl RemoteFolder,
        source: &str,
    ) -> Result<(), DownloadError> {
        let _exchanging = self.exchanging.lock().await;
        send_pending(remote, &self.copy, &self.changing, source).await
    }

    /// Sends what is pending, then brings what changed in the Nextcloud
    /// (docs/03, "Abrir e carregar", step 3).
    pub async fn exchange(
        &self,
        remote: &impl RemoteFolder,
        source: &str,
        mut progress: impl FnMut(Progress),
    ) -> Result<Summary, DownloadError> {
        let _exchanging = self.exchanging.lock().await;
        loop {
            send_pending(remote, &self.copy, &self.changing, source).await?;
            let _changing = self.changing.lock().await;
            // A change came in before the lock: it goes up first, or the
            // download would undo it.
            if !self.copy.state().pending.is_empty() {
                continue;
            }
            tokio::select! {
                biased;
                () = self.interrupt.notified() => {}
                result = download_all(remote, &self.copy, source, &mut progress) => return result,
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::push::tests::{SOURCE, cloud, copy_of};
    use super::*;
    use std::time::Duration;

    #[tokio::test]
    async fn a_change_during_a_download_is_immediate_and_not_undone() {
        let cloud = cloud();
        let copy = copy_of(&cloud, "during").await;
        let shared = SharedCopy::new(copy);
        cloud.slow.set(true);
        let user = async {
            // The download is waiting for an answer that takes an hour.
            tokio::time::sleep(Duration::from_millis(20)).await;
            let to = shared
                .change(|c| c.move_notebook("Projetos", "", "Trabalho", None))
                .await
                .unwrap();
            assert_eq!(shared.copy().note_body(&format!("{to}/a.md")).unwrap(), "a");
            cloud.slow.set(false);
        };
        let exchange = shared.exchange(&cloud, SOURCE, |_| {});
        let (result, ()) = tokio::time::timeout(Duration::from_secs(5), async {
            tokio::join!(exchange, user)
        })
        .await
        .expect("nobody waits for the download");
        assert_eq!(result.unwrap().removed, 0);
        assert!(cloud.has("Trabalho/a.md") && !cloud.has("Projetos"));
        assert_eq!(shared.copy().note_body("Trabalho/a.md").unwrap(), "a");
        assert!(shared.copy().state().pending.is_empty());
        std::fs::remove_dir_all(shared.copy().root()).unwrap();
    }
}
