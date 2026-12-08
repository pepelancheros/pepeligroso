// Importing three here (and only here) is what pulls it into this view's
// chunk. Remove once the Globe component imports it for real.
import { REVISION } from "three";

export function AroundTheWorldView() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-blue-500 px-6"
      data-three-revision={REVISION}
    >
      <h1 className="font-display text-6xl uppercase text-beige-500 md:text-8xl">
        La vuelta al mundo
      </h1>
    </main>
  );
}
