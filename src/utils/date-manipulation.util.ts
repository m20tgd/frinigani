export const getMonthAndYearString = (date: Date): string => {
  const [, month, , year] = date.toDateString().split(" ");
  return `${month} ${year}`;
};
