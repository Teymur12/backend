'use client'
import { useState, useEffect } from 'react';
import './weeklyschedule.css'
const ClockComponent = () => {
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [scheduleData, setScheduleData] = useState({});
  
  const [nonWorkingDays, setNonWorkingDays] = useState(new Set());

  // Generate time slots from 9:00 to 21:00 with 30-minute intervals
 const generateTimeSlots = () => {
    const slots = [];
    for (let hour = 9; hour <= 21; hour++) {
      slots.push(`${hour.toString().padStart(2, '0')}:00`);
      if (hour < 21) { // Don't add 21:30
        slots.push(`${hour.toString().padStart(2, '0')}:30`);
      }
    }
    return slots;
  };


  const timeSlots = generateTimeSlots();

  // Get Monday of current week
  const getMondayOfWeek = (date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff));
  };

  // Generate week days
  const generateWeekDays = () => {
    const monday = getMondayOfWeek(currentWeek);
    const days = [];
    const dayNames = ['Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə', 'Bazar'];
    
    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      days.push({
        name: dayNames[i],
        date: date.toLocaleDateString('az-AZ'),
        fullDate: date.toISOString().split('T')[0]
      });
    }
    return days;
  };

  const weekDays = generateWeekDays();





  // Load non-working days for current week
 useEffect(() => {
  const currentWeekKey = getMondayOfWeek(currentWeek).toISOString().split('T')[0];
  const storedHistory = localStorage.getItem('nonWorkingDaysHistory');

  if (storedHistory) {
    const parsedHistory = JSON.parse(storedHistory);
    if (parsedHistory[currentWeekKey]) {
      setNonWorkingDays(new Set(parsedHistory[currentWeekKey]));
    } else {
      setNonWorkingDays(new Set());
    }
  } else {
    setNonWorkingDays(new Set());
  }
}, [currentWeek]);


 

 

  // Check if slot is scheduled
  const isSlotScheduled = (dayIndex, timeSlot) => {
    const slotKey = `${dayIndex}-${timeSlot}`;
    return scheduleData[slotKey] && scheduleData[slotKey].isScheduled;
  };

  // Get schedule info for slot
  const getScheduleInfo = (dayIndex, timeSlot) => {
    const slotKey = `${dayIndex}-${timeSlot}`;
    return scheduleData[slotKey];
  };

  return (
    <div className="clock-container">
      <div className="header">
        <button 
          className="nav-button"
          onClick={() => {
            const newWeek = new Date(currentWeek);
            newWeek.setDate(currentWeek.getDate() - 7);
            setCurrentWeek(newWeek);
          }}
        >
          ← Əvvəlki həftə
        </button>
        
        <h2>Həftəlik Cədvəl</h2>
        
        <button 
          className="nav-button"
          onClick={() => {
            const newWeek = new Date(currentWeek);
            newWeek.setDate(currentWeek.getDate() + 7);
            setCurrentWeek(newWeek);
          }}
        >
          Növbəti həftə →
        </button>
      </div>

     

      <table className="schedule-table" style={{cursor:'pointer'}}>
        <thead>
          <tr>
            <th>Saat</th>
            {weekDays.map((day, index) => (
              <th key={index} className={nonWorkingDays.has(index) ? 'non-working-day' : ''}>
                <div className="day-header">
                  <div>{day.name}</div>
                  <div className="date">{day.date}</div>
                
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {timeSlots.map((timeSlot, timeIndex) => (
            <tr key={timeIndex}>
              <td className="time-slot">{timeSlot}</td>
              {weekDays.map((day, dayIndex) => {
                const slotKey = `${dayIndex}-${timeSlot}`;
                const isScheduled = isSlotScheduled(dayIndex, timeSlot);
                const scheduleInfo = getScheduleInfo(dayIndex, timeSlot);
                const isNonWorking = nonWorkingDays.has(dayIndex);
                
                return (
                  <td 
                    key={dayIndex} 
                    className={`schedule-cell ${isNonWorking ? 'non-working-day' : ''} ${isScheduled ? 'scheduled' : ''}`}
                  >
                    {!isNonWorking && (
                      <>
                     
                        {isScheduled ? (
                         
                          <div className="schedule-info">
                            <div className="teacher-name">{scheduleInfo.teacherName}</div>
                            <div className="specialty">{scheduleInfo.specialty}</div>
                            <div className="room-info">
                              {scheduleInfo.room} - {scheduleInfo.department}
                            </div>
                        
                          </div>
                        ) : (
                           <div></div>
                        )}
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

    
    </div>
  );
};

export default ClockComponent;