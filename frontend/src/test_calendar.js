const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

const generateFullCalendarDays = (year, month) => {
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  
  const prevMonthYear = month === 0 ? year - 1 : year;
  const prevMonth = month === 0 ? 11 : month - 1;
  const daysInPrevMonth = getDaysInMonth(prevMonthYear, prevMonth);
  
  const days = [];
  
  // Previous month padding
  for (let i = firstDay - 1; i >= 0; i--) {
    days.push({ 
      day: daysInPrevMonth - i, 
      month: prevMonth, 
      year: prevMonthYear, 
      isCurrentMonth: false 
    });
  }
  
  // Current month
  for (let i = 1; i <= daysInMonth; i++) {
    days.push({ 
      day: i, 
      month, 
      year, 
      isCurrentMonth: true 
    });
  }
  
  // Next month padding
  const remainingCells = 42 - days.length;
  const nextMonthYear = month === 11 ? year + 1 : year;
  const nextMonth = month === 11 ? 0 : month + 1;
  for (let i = 1; i <= remainingCells; i++) {
    days.push({ 
      day: i, 
      month: nextMonth, 
      year: nextMonthYear, 
      isCurrentMonth: false 
    });
  }
  
  return days;
};

const may2026 = generateFullCalendarDays(2026, 4); // May
console.log('May 2026 Calendar Days:', may2026.length);
console.log('First 7 days:', may2026.slice(0, 7));
console.log('Last 7 days:', may2026.slice(-7));
