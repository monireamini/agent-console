# Debugging in Kubernetes

For the local cluster made by `./k8s/up.sh`. Define a short name first, on its own line:

```bash
alias k='kubectl --context kind-agent-console -n agent-console'
```

## Where to look

| Command                                        | What it answers                                |
| ---------------------------------------------- | ---------------------------------------------- |
| `k get pods`                                   | Is it running, ready, restarting?              |
| `k describe pod -l app=agent-console`          | What did Kubernetes do? (pull, probe, kill)    |
| `k logs deploy/agent-console`                  | What did the app say?                          |
| `k logs deploy/agent-console --previous`       | What did it say before the last restart?       |
| `k exec deploy/agent-console -- env`           | Which settings does the container really have? |
| `k port-forward service/agent-console 3300:80` | Does it answer from outside?                   |

Each case below changes only the running cluster. Undo it with
`k rollout undo deployment/agent-console`.

## The image does not exist

```bash
k set image deployment/agent-console web=agent-console:nope
```

- **You see:** `ErrImagePull`, then `ImagePullBackOff`.
- **Look at:** `describe`. The container never started, so there are no logs.
- **Cause:** the tag is not on the node, and it cannot be pulled from a registry.
- **Fix:** use the right tag, and load the image with `kind load docker-image`.

## The liveness probe is wrong

```bash
k patch deployment agent-console --type=json -p '[{"op":"replace","path":"/spec/template/spec/containers/0/livenessProbe/httpGet/path","value":"/nope"}]'
```

- **You see:** `0/1 Running`, and `RESTARTS` goes up.
- **Look at:** `describe`. It shows `Liveness probe failed` with status 404.
- **Cause:** the app is healthy, but Kubernetes asks the wrong address.
- **Fix:** correct the path in `k8s/app/deployment.yaml`.

## A setting is wrong

```bash
k set env deployment/agent-console AGENT_PROVIDER=nope
```

- **You see:** `Error`, then `CrashLoopBackOff`.
- **Look at:** `logs`. It names the unknown provider.
- **Cause:** `src/instrumentation.ts` checks the value at startup and exits.
- **Fix:** set `mock` or `ollama` in `k8s/app/configmap.yaml`.

Before the startup check, this pod was `1/1 Running` and `/api/health` answered 200, while every
chat request failed with 500. A health check only proves what it actually checks.
