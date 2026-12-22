"""mitmproxy addon for story 0.1-07: plays a company network that inspects
HTTPS. It answers every request itself, like a Nextcloud's status.php, without
going anywhere, and logs the method, host and path of each request (never
headers or bodies) to the file in DONOTE_PROXY_LOG. The DoNote's requests must
never show up there: the handshake has to fail first."""

import json
import os

from mitmproxy import http

LOG = os.environ["DONOTE_PROXY_LOG"]
STATUS = json.dumps(
    {"installed": True, "version": "35.0.4.1", "productname": "Nextcloud"}
).encode()


def request(flow: http.HTTPFlow) -> None:
    with open(LOG, "a", encoding="utf-8") as log:
        log.write(f"{flow.request.method} {flow.request.pretty_host}{flow.request.path}\n")
    flow.response = http.Response.make(
        200, STATUS, {"Content-Type": "application/json"}
    )
