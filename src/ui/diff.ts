export type DiffLine = {
  type: "same" | "removed" | "added";
  text: string;
  oldLine?: number;
  newLine?: number;
};

// Caps the LCS table at 1,000,000 cells (about 2 MB as Uint16).
const MAX_CELLS = 1_000_000;

// CRLF becomes LF and one final newline is ignored. Other whitespace is kept.
const split = (source: string) =>
  source.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");

export function diffLines(before: string, after: string): DiffLine[] {
  const a = split(before),
    b = split(after);
  let start = 0,
    endA = a.length,
    endB = b.length;
  while (start < endA && start < endB && a[start] === b[start]) start++;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const out: DiffLine[] = [];
  let i = 0,
    j = 0;
  const same = () => {
    out.push({ type: "same", text: a[i], oldLine: i + 1, newLine: j + 1 });
    i++;
    j++;
  };
  const remove = () => {
    out.push({ type: "removed", text: a[i], oldLine: i + 1 });
    i++;
  };
  const add = () => {
    out.push({ type: "added", text: b[j], newLine: j + 1 });
    j++;
  };

  while (i < start) same();

  const n = endA - start,
    m = endB - start,
    width = m + 1;
  if ((n + 1) * width <= MAX_CELLS) {
    // lcs[x * width + y] = common lines between a from x and b from y.
    const lcs = new Uint16Array((n + 1) * width);
    for (let x = n - 1; x >= 0; x--)
      for (let y = m - 1; y >= 0; y--)
        lcs[x * width + y] =
          a[start + x] === b[start + y]
            ? lcs[(x + 1) * width + y + 1] + 1
            : Math.max(lcs[(x + 1) * width + y], lcs[x * width + y + 1]);
    while (i < endA && j < endB) {
      const x = i - start,
        y = j - start;
      if (a[i] === b[j]) same();
      else if (lcs[(x + 1) * width + y] >= lcs[x * width + y + 1]) remove();
      else add();
    }
  }
  // Leftovers, or the whole changed block when it is too large to compare.
  while (i < endA) remove();
  while (j < endB) add();
  while (i < a.length) same();
  return out;
}

// Changed lines with their context. Overlapping context joins into one hunk.
export function hunks(lines: DiffLine[], context = 2): DiffLine[][] {
  const out: DiffLine[][] = [];
  let end = 0;
  lines.forEach((line, i) => {
    if (line.type === "same") return;
    const from = Math.max(i - context, 0),
      to = Math.min(i + context + 1, lines.length);
    if (out.length && from <= end)
      out[out.length - 1].push(...lines.slice(end, to));
    else out.push(lines.slice(from, to));
    end = to;
  });
  return out;
}
