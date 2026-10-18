// Chat messages and Marking Mode entries live in separate stores but share
// one conversation; a global counter keeps them in the order they happened.
let last = 0;

export function nextSeq(): number {
  return ++last;
}
