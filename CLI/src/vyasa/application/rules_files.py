"""What rules and skills share: where a workspace's files live."""
import hashlib
import os


def workspace_key(root: str) -> str:
    return hashlib.sha256(os.path.normcase(os.path.normpath(str(root))).encode("utf-8")).hexdigest()[:12]
