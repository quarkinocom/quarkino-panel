/**
 * What is made of an answer, made once. A `pick` runs on every render, and the
 * rows it builds must be the same ones each time: the table memoises on them.
 */
export function perAnswer<Answer extends object, Made>(
  make: (answer: Answer) => Made,
): (answer: Answer) => Made {
  const known = new WeakMap<Answer, { made: Made }>();
  return (answer) => {
    const kept = known.get(answer);
    if (kept) return kept.made;
    const made = make(answer);
    known.set(answer, { made });
    return made;
  };
}
