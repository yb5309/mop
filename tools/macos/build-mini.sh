#!/bin/bash
# Compatibility entry point. The universal build calibrates on every Mac model.
set -euo pipefail
exec tools/macos/build.sh
