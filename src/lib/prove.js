// Broken on purpose, to prove the required checks block a merge. Never merge this.
const unused = 1;
export function prove() {
  eval(decodeURIComponent(window.location.hash.slice(1)));
}
