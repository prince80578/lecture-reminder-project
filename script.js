/**
 * College Lecture Reminder App
 * Features: Add lectures, weekly calendar, notifications, dark mode, responsive design
 */

class LectureReminderApp {
    constructor() {
        this.lectures = this.loadLectures();
        this.notificationCheckInterval = null;
        this.subjectColors = new Map();
        this.colorIndex = 0;
        
        this.init();
    }

    /**
     * Initialize the application
     */
    init() {
        this.setupEventListeners();
        this.setupTheme();
        this.renderCalendar();
        this.startNotificationCheck();
        this.checkNotificationPermission();
    }

    /**
     * Set up all event listeners
     */
    setupEventListeners() {
        // Form submission
        document.getElementById('lectureForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addLecture();
        });

        // Theme toggle
        document.getElementById('themeToggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        // Notification permission
        document.getElementById('enableNotifications')?.addEventListener('click', () => {
            this.requestNotificationPermission();
        });

        document.getElementById('dismissBanner')?.addEventListener('click', () => {
            document.getElementById('notificationBanner').classList.add('hidden');
        });

        document.getElementById('dismissNotification')?.addEventListener('click', () => {
            document.getElementById('notificationPopup').classList.add('hidden');
        });
    }

    /**
     * Set up theme functionality
     */
    setupTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);
    }

    /**
     * Toggle between light and dark themes
     */
    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        this.updateThemeIcon(newTheme);
    }

    /**
     * Update theme toggle icon
     */
    updateThemeIcon(theme) {
        const icon = document.querySelector('.theme-icon');
        icon.textContent = theme === 'dark' ? '☀️' : '🌙';
    }

    /**
     * Add a new lecture
     */
    addLecture() {
        const form = document.getElementById('lectureForm');
        const formData = new FormData(form);
        
        const lecture = {
            id: Date.now().toString(),
            subject: document.getElementById('subjectName').value.trim(),
            day: document.getElementById('dayOfWeek').value,
            startTime: document.getElementById('startTime').value,
            endTime: document.getElementById('endTime').value,
            reminderTime: parseInt(document.getElementById('reminderTime').value),
            createdAt: new Date().toISOString()
        };

        // Validation
        if (!this.validateLecture(lecture)) {
            return;
        }

        // Assign color to subject if not already assigned
        if (!this.subjectColors.has(lecture.subject)) {
            this.subjectColors.set(lecture.subject, (this.colorIndex % 8) + 1);
            this.colorIndex++;
        }

        this.lectures.push(lecture);
        this.saveLectures();
        this.renderCalendar();
        
        // Add success animation to button
        const addBtn = document.querySelector('.add-btn');
        addBtn.classList.add('success');
        setTimeout(() => addBtn.classList.remove('success'), 600);
        
        form.reset();

        // Show success feedback
        this.showToast('Lecture added successfully! 📚');
    }

    /**
     * Validate lecture data
     */
    validateLecture(lecture) {
        if (!lecture.subject || !lecture.day || !lecture.startTime || !lecture.endTime) {
            this.showToast('Please fill in all fields', 'error');
            return false;
        }

        if (lecture.startTime >= lecture.endTime) {
            this.showToast('End time must be after start time', 'error');
            return false;
        }

        // Check for overlapping lectures
        const overlapping = this.lectures.find(existing => 
            existing.day === lecture.day &&
            this.timesOverlap(existing.startTime, existing.endTime, lecture.startTime, lecture.endTime)
        );

        if (overlapping) {
            this.showToast('This time slot overlaps with another lecture', 'error');
            return false;
        }

        return true;
    }

    /**
     * Check if two time ranges overlap
     */
    timesOverlap(start1, end1, start2, end2) {
        return start1 < end2 && start2 < end1;
    }

    /**
     * Delete a lecture
     */
    deleteLecture(lectureId) {
        if (confirm('Are you sure you want to delete this lecture?')) {
            this.lectures = this.lectures.filter(lecture => lecture.id !== lectureId);
            this.saveLectures();
            this.renderCalendar();
            this.showToast('Lecture deleted successfully');
        }
    }

    /**
     * Render the weekly calendar
     */
    renderCalendar() {
        const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        
        days.forEach(day => {
            const container = document.getElementById(`${day}-lectures`);
            const dayLectures = this.lectures
                .filter(lecture => lecture.day === day)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));

            container.innerHTML = '';

            if (dayLectures.length === 0) {
                container.innerHTML = '<p class="no-lectures">No lectures scheduled</p>';
                return;
            }

            dayLectures.forEach(lecture => {
                const lectureCard = this.createLectureCard(lecture);
                container.appendChild(lectureCard);
            });
        });
    }

    /**
     * Create a lecture card element
     */
    createLectureCard(lecture) {
        const card = document.createElement('div');
        card.className = 'lecture-card';
        
        // Add subject color
        const colorClass = `subject-color-${this.subjectColors.get(lecture.subject) || 1}`;
        card.classList.add(colorClass);

        // Check if lecture is ongoing or upcoming
        const status = this.getLectureStatus(lecture);
        if (status.isOngoing) {
            card.classList.add('ongoing');
        } else if (status.isUpcoming) {
            card.classList.add('upcoming');
        }

        const timeString = `${this.formatTime(lecture.startTime)} - ${this.formatTime(lecture.endTime)}`;
        
        card.innerHTML = `
            <div class="lecture-subject">${lecture.subject}</div>
            <div class="lecture-time">${timeString}</div>
            ${status.isOngoing ? `
                <div class="lecture-status ongoing">Ongoing</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${status.progress}%"></div>
                </div>
            ` : ''}
            ${status.isUpcoming ? '<div class="lecture-status upcoming">Starting Soon</div>' : ''}
            <button class="delete-btn" onclick="app.deleteLecture('${lecture.id}')" title="Delete lecture">×</button>
        `;

        return card;
    }

    /**
     * Get lecture status (ongoing, upcoming, etc.)
     */
    getLectureStatus(lecture) {
        const now = new Date();
        const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        
        if (lecture.day !== currentDay) {
            return { isOngoing: false, isUpcoming: false };
        }

        const currentTime = now.getHours() * 60 + now.getMinutes();
        const startMinutes = this.timeToMinutes(lecture.startTime);
        const endMinutes = this.timeToMinutes(lecture.endTime);
        const reminderTime = lecture.reminderTime || 10;

        const isOngoing = currentTime >= startMinutes && currentTime <= endMinutes;
        const isUpcoming = startMinutes - currentTime <= reminderTime && startMinutes > currentTime;

        let progress = 0;
        if (isOngoing) {
            progress = ((currentTime - startMinutes) / (endMinutes - startMinutes)) * 100;
        }

        return { isOngoing, isUpcoming, progress: Math.round(progress) };
    }

    /**
     * Convert time string to minutes
     */
    timeToMinutes(timeString) {
        const [hours, minutes] = timeString.split(':').map(Number);
        return hours * 60 + minutes;
    }

    /**
     * Format time for display
     */
    formatTime(timeString) {
        const [hours, minutes] = timeString.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const displayHour = hour % 12 || 12;
        return `${displayHour}:${minutes} ${ampm}`;
    }

    /**
     * Start checking for notifications
     */
    startNotificationCheck() {
        // Check every minute
        this.notificationCheckInterval = setInterval(() => {
            this.checkForUpcomingLectures();
            this.renderCalendar(); // Update progress bars
        }, 60000);

        // Initial check
        this.checkForUpcomingLectures();
    }

    /**
     * Check for upcoming lectures and show notifications
     */
    checkForUpcomingLectures() {
        const now = new Date();
        const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
        const currentTime = now.getHours() * 60 + now.getMinutes();

        this.lectures.forEach(lecture => {
            if (lecture.day === currentDay) {
                const startMinutes = this.timeToMinutes(lecture.startTime);
                const minutesUntilStart = startMinutes - currentTime;
                const reminderTime = lecture.reminderTime || 10; // Default to 10 minutes if not set

                // Show notification if lecture starts within the custom reminder time
                if (minutesUntilStart > 0 && minutesUntilStart <= reminderTime) {
                    this.showLectureNotification(lecture, minutesUntilStart);
                }
            }
        });
    }

    /**
     * Show lecture notification
     */
    showLectureNotification(lecture, minutesUntil) {
        const message = `Your ${lecture.subject} lecture starts in ${minutesUntil} minute${minutesUntil !== 1 ? 's' : ''}!`;
        
        // Try browser notification first
        if (Notification.permission === 'granted') {
            new Notification('📚 Lecture Reminder', {
                body: message,
                icon: '/favicon.ico',
                tag: `lecture-${lecture.id}` // Prevent duplicate notifications
            });
        }

        // Show in-app notification
        this.showInAppNotification(message);
    }

    /**
     * Show in-app notification popup
     */
    showInAppNotification(message) {
        const popup = document.getElementById('notificationPopup');
        const messageElement = document.getElementById('notificationMessage');
        
        messageElement.textContent = message;
        popup.classList.remove('hidden');
        
        // Add shake animation for attention
        setTimeout(() => {
            popup.classList.add('shake');
            setTimeout(() => popup.classList.remove('shake'), 500);
        }, 100);

        // Auto-hide after 10 seconds
        setTimeout(() => {
            popup.classList.add('hidden');
        }, 10000);
    }

    /**
     * Check notification permission and show banner if needed
     */
    checkNotificationPermission() {
        if ('Notification' in window && Notification.permission === 'default') {
            document.getElementById('notificationBanner').classList.remove('hidden');
        }
    }

    /**
     * Request notification permission
     */
    async requestNotificationPermission() {
        if ('Notification' in window) {
            const permission = await Notification.requestPermission();
            
            if (permission === 'granted') {
                document.getElementById('notificationBanner').classList.add('hidden');
                this.showToast('Notifications enabled! 🔔');
            } else {
                this.showToast('Notifications denied. You can enable them in browser settings.', 'warning');
            }
        } else {
            this.showToast('Notifications not supported in this browser', 'error');
        }
    }

    /**
     * Show toast notification
     */
    showToast(message, type = 'success') {
        // Create toast element
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        
        // Add styles
        Object.assign(toast.style, {
            position: 'fixed',
            top: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#10b981',
            color: 'white',
            padding: '12px 24px',
            borderRadius: '8px',
            zIndex: '1001',
            animation: 'slideDown 0.3s ease-out'
        });

        document.body.appendChild(toast);

        // Remove after 3 seconds
        setTimeout(() => {
            toast.style.animation = 'slideUp 0.3s ease-out';
            setTimeout(() => {
                document.body.removeChild(toast);
            }, 300);
        }, 3000);
    }

    /**
     * Load lectures from localStorage
     */
    loadLectures() {
        try {
            const stored = localStorage.getItem('lectures');
            const lectures = stored ? JSON.parse(stored) : [];
            
            // Rebuild subject colors map
            lectures.forEach(lecture => {
                if (!this.subjectColors.has(lecture.subject)) {
                    this.subjectColors.set(lecture.subject, (this.colorIndex % 8) + 1);
                    this.colorIndex++;
                }
            });
            
            return lectures;
        } catch (error) {
            console.error('Error loading lectures:', error);
            return [];
        }
    }

    /**
     * Save lectures to localStorage
     */
    saveLectures() {
        try {
            localStorage.setItem('lectures', JSON.stringify(this.lectures));
        } catch (error) {
            console.error('Error saving lectures:', error);
            this.showToast('Error saving data', 'error');
        }
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new LectureReminderApp();
});

// Add CSS for toast animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideUp {
        from {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
        }
        to {
            opacity: 0;
            transform: translateX(-50%) translateY(-20px);
        }
    }
    
    .no-lectures {
        color: var(--text-secondary);
        font-style: italic;
        text-align: center;
        padding: 20px;
    }
`;
document.head.appendChild(style);