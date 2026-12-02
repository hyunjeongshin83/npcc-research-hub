#!/usr/bin/env bash
# Setup script for the Claude Code cloud environment (runs before the task). No secrets here.
set -e
node --version
npm --prefix tests install --no-audit --no-fund