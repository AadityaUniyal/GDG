import { HubTrouble } from "@/components/hub/hub-trouble";

/** A page inside a hub that doesn't exist or is switched off (a removed task, a tab the organisers turned off). */
export default function HubNotFound() {
  return (
    <HubTrouble kind="lost" title="This page isn't on this branch" command="git checkout this-page" output="error: pathspec 'this-page' did not match any file(s) known to git">
      It may have been removed, or the organisers switched this part of the hub off. Everything else is where you left it.
    </HubTrouble>
  );
}
