#!/bin/sh
# Creates the cluster if needed, builds the image, loads it and deploys. Safe to run again.
set -eu
cd "$(dirname "$0")/.."

if ! kind get clusters | grep -qx agent-console; then
  kind create cluster --config k8s/kind.yaml
fi

docker build -t agent-console:local .
kind load docker-image agent-console:local --name agent-console

kubectl --context kind-agent-console apply -f k8s/app/
# The tag does not change between builds, so ask for new pods explicitly.
kubectl --context kind-agent-console -n agent-console rollout restart deployment/agent-console
kubectl --context kind-agent-console -n agent-console rollout status deployment/agent-console --timeout=120s
