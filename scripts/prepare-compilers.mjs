// Explicit operator action only. Never provision cloud resources during a build.
import { Sandbox } from "@vercel/sandbox";
const vm = await Sandbox.create({ timeout: 300000, persistent: false });
try {
  const setup = await vm.runCommand("bash", [
    "-ec",
    `
 if ! (command -v g++ && command -v go && command -v javac); then
   if command -v dnf; then sudo dnf install -y gcc-c++ java-21-amazon-corretto-devel golang
   else sudo apt-get update && sudo apt-get install -y g++ default-jdk golang-go; fi
 fi
 g++ --version && javac -version && go version && command -v timeout
 go build encoding/json fmt
 `,
  ]);
  if (setup.exitCode !== 0) throw Error(await setup.stderr());
  await vm.updateNetworkPolicy("deny-all");
  const snapshot = await vm.snapshot({ expiration: 0 });
  console.log("SIGNAL_COMPILER_SNAPSHOT=" + snapshot.snapshotId);
} finally {
  await vm.stop().catch(() => {});
}
