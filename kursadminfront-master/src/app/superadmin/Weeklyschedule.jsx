'use client'
import { useState, useEffect } from 'react';
import Cookies from 'js-cookie';
import './weeklyschedule.css'

const ClockComponent = () => {
  const token = Cookies.get('token');
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [scheduleData, setScheduleData] = useState({});
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); // 'create' or 'edit'
  const [formData, setFormData] = useState({
    teacherName: '',
    teacherId: '',
    specialty: '',
    specialtyId: '',
    department: '',
    departmentId: '',
    room: '',
    roomId: ''
  });
  const [nonWorkingDays, setNonWorkingDays] = useState(new Set());
  const [nonWorkingDaysHistory, setNonWorkingDaysHistory] = useState({});

  // Backend data states
  const [teachers, setTeachers] = useState([]);
  const [specialities, setSpecialities] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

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

  // Fetch all required data from backend
  useEffect(() => {
    const fetchAllData = async () => {
      setLoading(true);
      try {
        // Parallel fetch all data
        const [teachersRes, specialitiesRes, departmentsRes, roomsRes] = await Promise.all([
          fetch(`https://kursadminbackend.onrender.com/api/teacher/${token}`),
          fetch(`https://kursadminbackend.onrender.com/api/speciality/${token}`),
          fetch(`https://kursadminbackend.onrender.com/api/department/${token}`),
          fetch(`https://kursadminbackend.onrender.com/api/room/${token}`)
        ]);

        if (teachersRes.ok) {
          const teachersData = await teachersRes.json();
          setTeachers(teachersData.data ? teachersData.data : []);
        }

        if (specialitiesRes.ok) {
          const specialitiesData = await specialitiesRes.json();
          setSpecialities(specialitiesData.specialities || []);
        }

        if (departmentsRes.ok) {
          const departmentsData = await departmentsRes.json();
          setDepartments(departmentsData.departments || []);
        }

        if (roomsRes.ok) {
          const roomsData = await roomsRes.json();
          setRooms(roomsData.rooms || []);
        }

      } catch (error) {
        console.error('Məlumatları yükləməkdə xəta:', error);
        alert('Məlumatlar yüklənmədi. Səhifəni yeniləyin.');
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchAllData();
    }
  }, [token]);

  // Fetch schedule data for current week
  useEffect(() => {
    const fetchWeekSchedule = async () => {
      if (!token) return;

      try {
        const mondayDate = getMondayOfWeek(currentWeek).toISOString().split('T')[0];
        const response = await fetch(
          `https://kursadminbackend.onrender.com/api/schedule/by-week/${token}?weekStartDate=${mondayDate}`
        );

        if (response.ok) {
          const data = await response.json();
          const newScheduleData = {};

          // Convert backend schedule data to frontend format
          const dayMapping = {
            'Monday': 0,
            'Tuesday': 1, 
            'Wednesday': 2,
            'Thursday': 3,
            'Friday': 4,
            'Saturday': 5,
            'Sunday': 6
          };

          Object.entries(data.schedules).forEach(([dayName, schedules]) => {
            const dayIndex = dayMapping[dayName];
            schedules.forEach(schedule => {
              const slotKey = `${dayIndex}-${schedule.timeSlot}`;
              newScheduleData[slotKey] = {
                teacherName: `${schedule.teacher.name} ${schedule.teacher.surname} ${schedule.teacher.fathername}`,
                teacherId: schedule.teacher._id,
                specialty: schedule.specialty.specialityName,
                specialtyId: schedule.specialty._id,
                department: schedule.department.departmentName,
                departmentId: schedule.department._id,
                room: schedule.room.roomName,
                roomId: schedule.room._id,
                isScheduled: true
              };
            });
          });

          setScheduleData(newScheduleData);
        }
      } catch (error) {
        console.error('Həftəlik cədvəli yükləməkdə xəta:', error);
      }
    };

    fetchWeekSchedule();
  }, [currentWeek, token]);

  // Handle slot selection
  const handleSlotSelect = (dayIndex, timeSlot, isChecked) => {
    const slotKey = `${dayIndex}-${timeSlot}`;
    
    if (isChecked) {
      setSelectedSlots([...selectedSlots, slotKey]);
    } else {
      setSelectedSlots(selectedSlots.filter(slot => slot !== slotKey));
    }
  };

  // Toggle non-working day and sync with backend
  const toggleNonWorkingDay = async (dayIndex) => {
    const currentWeekKey = getMondayOfWeek(currentWeek).toISOString().split('T')[0];
    const newNonWorkingDays = new Set(nonWorkingDays);
    const newHistory = { ...nonWorkingDaysHistory };

    if (!newHistory[currentWeekKey]) {
      newHistory[currentWeekKey] = new Set();
    }

    const isCurrentlyNonWorking = newNonWorkingDays.has(dayIndex);
    const newStatus = !isCurrentlyNonWorking;

    if (isCurrentlyNonWorking) {
      newNonWorkingDays.delete(dayIndex);
      newHistory[currentWeekKey].delete(dayIndex);
    } else {
      newNonWorkingDays.add(dayIndex);
      newHistory[currentWeekKey].add(dayIndex);
    }

    // Update local state
    setNonWorkingDays(newNonWorkingDays);
    setNonWorkingDaysHistory(newHistory);

    // Sync with backend
    try {
      const response = await fetch(`https://kursadminbackend.onrender.com/api/schedule/${token}/working-day`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          weekStartDate: currentWeekKey,
          dayIndex: dayIndex,
          isNonWorkingDay: newStatus
        }),
      });

      if (!response.ok) {
        // If backend fails, revert local changes
        setNonWorkingDays(nonWorkingDays);
        setNonWorkingDaysHistory(nonWorkingDaysHistory);
        console.error('Backend-də iş günü statusu yenilənmədi');
      }
    } catch (error) {
      // If backend fails, revert local changes
      setNonWorkingDays(nonWorkingDays);
      setNonWorkingDaysHistory(nonWorkingDaysHistory);
      console.error('Backend ilə əlaqə xətası:', error);
    }

    // Save to localStorage
    const serializedHistory = {};
    Object.keys(newHistory).forEach(key => {
      serializedHistory[key] = Array.from(newHistory[key]);
    });
    localStorage.setItem('nonWorkingDaysHistory', JSON.stringify(serializedHistory));
  };

  // Load non-working days from localStorage on week change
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

  const openCreateModal = () => {
    if (selectedSlots.length === 0) {
      alert('Zəhmət olmasa vaxt intervalları seçin');
      return;
    }
    setModalMode('create');
    setFormData({
      teacherName: '',
      teacherId: '',
      specialty: '',
      specialtyId: '',
      department: '',
      departmentId: '',
      room: '',
      roomId: ''
    });
    setIsModalOpen(true);
  };

  // Open modal for editing existing schedule
  const openEditModal = (scheduleKey) => {
    const schedule = scheduleData[scheduleKey];
    setModalMode('edit');
    setFormData(schedule);
    setSelectedSlots([scheduleKey]);
    setIsModalOpen(true);
  };

  // Helper function to handle teacher selection
  const handleTeacherChange = (value) => {
    const selectedTeacher = teachers.find(teacher => teacher._id === value);
    setFormData({
      ...formData,
      teacherName: selectedTeacher ? `${selectedTeacher.name} ${selectedTeacher.surname} ${selectedTeacher.fathername}` : '',
      teacherId: value
    });
  };

  // Helper function to handle specialty selection
  const handleSpecialtyChange = (value) => {
    const selectedSpecialty = specialities.find(specialty => specialty._id === value);
    setFormData({
      ...formData,
      specialty: selectedSpecialty ? selectedSpecialty.specialityName : '',
      specialtyId: value
    });
  };

  // Helper function to handle department selection
  const handleDepartmentChange = (value) => {
    const selectedDepartment = departments.find(dept => dept._id === value);
    setFormData({
      ...formData,
      department: selectedDepartment ? selectedDepartment.departmentName : '',
      departmentId: value
    });
  };

  // Helper function to handle room selection
  const handleRoomChange = (value) => {
    const selectedRoom = rooms.find(room => room._id === value);
    setFormData({
      ...formData,
      room: selectedRoom ? selectedRoom.roomName : '',
      roomId: value
    });
  };

  // Handle form submission with backend integration
  const handleFormSubmit = async () => {
    console.log(formData);
    
    if (!formData.teacherId || !formData.specialtyId || !formData.departmentId || !formData.roomId) {
      alert('Bütün sahələri doldurun!');
      return;
    }

    try {
      const mondayDate = getMondayOfWeek(currentWeek).toISOString().split('T')[0];

      if (modalMode === 'create') {
        // Create new schedule entries
        const slots = selectedSlots.map(slotKey => {
          const [dayIndex, timeSlot] = slotKey.split('-');
          return {
            dayIndex: parseInt(dayIndex),
            timeSlot,
            teacher: formData.teacherId,
            specialty: formData.specialtyId,
            department: formData.departmentId,
            room: formData.roomId
          };
        });

        const response = await fetch(`https://kursadminbackend.onrender.com/api/schedule/${token}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            weekStartDate: mondayDate,
            slots: slots
          }),
        });
        
        if (response.ok) {
          const result = await response.json();
          
          // Update local schedule data
          const newScheduleData = { ...scheduleData };
          selectedSlots.forEach(slotKey => {
            newScheduleData[slotKey] = {
              ...formData,
              isScheduled: true
            };
          });
          setScheduleData(newScheduleData);
          
          alert(`${result.schedules.length} cədvəl uğurla yaradıldı!`);
          if (result.errors && result.errors.length > 0) {
            console.warn('Bəzi xətalar:', result.errors);
          }
        } else {
          const errorData = await response.json();
          alert(errorData.message || 'Cədvəl yaradılmadı!');
          console.log(errorData);
          
          return;
        }

      } else if (modalMode === 'edit') {
        // Update existing schedule
        const slotKey = selectedSlots[0];
        const [dayIndex, timeSlot] = slotKey.split('-');

        const response = await fetch(`https://kursadminbackend.onrender.com/api/schedule/${token}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            weekStartDate: mondayDate,
            slots: [{
              dayIndex: parseInt(dayIndex),
              timeSlot,
              teacher: formData.teacherId,
              specialty: formData.specialtyId,
              department: formData.departmentId,
              room: formData.roomId
            }]
          }),
        });

        if (response.ok) {
          // Update local schedule data
          const newScheduleData = { ...scheduleData };
          newScheduleData[slotKey] = {
            ...formData,
            isScheduled: true
          };
          setScheduleData(newScheduleData);
          alert('Cədvəl uğurla yeniləndi!');
        } else {
          const errorData = await response.json();
          alert(errorData.message || 'Cədvəl yenilənmədi!');
          return;
        }
      }

    } catch (error) {
      console.error('Backend əməliyyatında xəta:', error);
      alert('Xəta baş verdi!');
      return;
    }

    setSelectedSlots([]);
    setIsModalOpen(false);
  };

  // Clear single slot with backend sync
  const clearSingleSlot = async (slotKey) => {
    if (!confirm('Bu saatı boşaltmaq istədiyinizə əminsiniz?')) return;

    try {
      const [dayIndex, timeSlot] = slotKey.split('-');
      const mondayDate = getMondayOfWeek(currentWeek).toISOString().split('T')[0];

      const response = await fetch(`https://kursadminbackend.onrender.com/api/schedule/${token}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          weekStartDate: mondayDate,
          slots: [{
            dayIndex: parseInt(dayIndex),
            timeSlot
          }]
        }),
      });

      if (response.ok) {
        // Update local schedule data
        const newScheduleData = { ...scheduleData };
        delete newScheduleData[slotKey];
        setScheduleData(newScheduleData);
        alert('Saat uğurla boşaldıldı!');
      } else {
        const errorData = await response.json();
        alert(errorData.message || 'Saat boşaldılmadı!');
      }
    } catch (error) {
      console.error('Silinmə zamanı xəta:', error);
      alert('Xəta baş verdi!');
    }
  };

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

  // Show loading state
  if (loading) {
    return (
      <div className="clock-container">
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <h2>Məlumatlar yüklənir...</h2>
        </div>
      </div>
    );
  }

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
                  <label className="non-working-checkbox">
                    <input
                      type="checkbox"
                      checked={nonWorkingDays.has(index)}
                      onChange={() => toggleNonWorkingDay(index)}
                    />
                    Qeyri-iş günü
                  </label>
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
                        {!isScheduled ? (
                          <input
                            type="checkbox"
                            checked={selectedSlots.includes(slotKey)}
                            onChange={(e) => handleSlotSelect(dayIndex, timeSlot, e.target.checked)}
                          />
                        ) : (
                          <div className="schedule-info">
                            <div className="teacher-name">{scheduleInfo.teacherName}</div>
                            <div className="specialty">{scheduleInfo.specialty}</div>
                            <div className="room-info">
                              {scheduleInfo.room} - {scheduleInfo.department}
                            </div>
                            <div className="action-buttons">
                              <button 
                                className="edit-button"
                                onClick={() => openEditModal(slotKey)}
                              >
                                Yenilə
                              </button>
                              <button 
                                className="clear-slot-button"
                                onClick={() => clearSingleSlot(slotKey)}
                              >
                                Saatı boşalt
                              </button>
                            </div>
                          </div>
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

      <div className="controls" style={{width:'100%', marginTop:'20px',display:'flex',justifyContent:'end'}}>
        <button className="confirm-button" style={{width:''}} onClick={openCreateModal}>
          Təsdiq et
        </button>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>{modalMode === 'create' ? 'Yeni Cədvəl' : 'Cədvəli Yenilə'}</h3>
              <button 
                className="close-button"
                onClick={() => setIsModalOpen(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-form">
              <div className="form-group">
                <label>Müəllimin adı:</label>
                <select
                  value={formData.teacherId}
                  onChange={(e) => handleTeacherChange(e.target.value)}
                  required
                >
                  <option value="">Seçin</option>
                  {teachers.map((teacher) => (
                    <option key={teacher._id} value={teacher._id}>
                      {teacher.name} {teacher.surname} {teacher.fathername}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>İxtisas:</label>
                <select
                  value={formData.specialtyId}
                  onChange={(e) => handleSpecialtyChange(e.target.value)}
                  required
                >
                  <option value="">Seçin</option>
                  {specialities.map((specialty) => (
                    <option key={specialty._id} value={specialty._id}>
                      {specialty.specialityName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Bölmə:</label>
                <select
                  value={formData.departmentId}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                  required
                >
                  <option value="">Seçin</option>
                  {departments.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.departmentName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Otaq:</label>
                <select
                  value={formData.roomId}
                  onChange={(e) => handleRoomChange(e.target.value)}
                  required
                >
                  <option value="">Seçin</option>
                  {rooms.map((room) => (
                    <option key={room._id} value={room._id}>
                      {room.roomName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="modal-buttons">
                <button 
                  type="button" 
                  className="save-button"
                  onClick={handleFormSubmit}
                >
                  {modalMode === 'create' ? 'Saxla' : 'Yenilə'}
                </button>
                <button 
                  type="button" 
                  className="cancel-button"
                  onClick={() => setIsModalOpen(false)}
                >
                  Ləğv et
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClockComponent;