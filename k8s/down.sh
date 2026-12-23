#!/bin/sh
# Deletes the whole local cluster.
set -eu
kind delete cluster --name agent-console
