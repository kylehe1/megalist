// Brings a row into view by scrolling only its list, never the page. `covered` is how much of the top is under a heading.
export function showRow(list, row, covered = 0) {
  const listBox = list.getBoundingClientRect();
  const rowBox = row.getBoundingClientRect();
  if (rowBox.top < listBox.top + covered || rowBox.bottom > listBox.bottom) {
    list.scrollTop += rowBox.top - listBox.top - covered;
  }
}
