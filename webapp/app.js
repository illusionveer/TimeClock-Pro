// TimeClock Pro - Supabase Integration
class TimeClockApp {
    constructor() {
        // Supabase configuration
        this.supabaseUrl = 'https://vvywivejtjtmecfnonkv.supabase.co';
        this.supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ2eXdpdmVqdGp0bWVjZm5vbmt2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU3MjcwNDgsImV4cCI6MjA3MTMwMzA0OH0.QxmKhXynw7sJ4UtyQfOAI9K6j9LG9MAn-dj_5tCVPc8';
        
        // Initialize Supabase client
        this.supabase = supabase.createClient(this.supabaseUrl, this.supabaseKey);
        
        // App state
        this.employees = [];
        this.timeEntries = [];
        this.currentEmployee = null;
        this.isConnected = false;
        
        this.init();
    }

    async init() {
        try {
            await this.testConnection();
            this.setupEventListeners();
            this.updateCurrentTime();
            this.startClock();
            await this.loadEmployees();
            await this.loadTimeEntries();
            this.updateTodayActivity();
            this.loadReportEmployees();
            this.setupRealtimeSubscriptions();
            
            // Add sample data if none exists
            if (this.employees.length === 0) {
                await this.addSampleData();
            }
        } catch (error) {
            console.error('Initialization error:', error);
            this.showStatus('Failed to connect to database. Check your connection.', 'error');
        }
    }

    async testConnection() {
        try {
            const { data, error } = await this.supabase
                .from('employees')
                .select('count')
                .limit(1);
            
            if (error) throw error;
            
            this.isConnected = true;
            this.updateConnectionStatus('🟢 Connected to Supabase', 'connected');
            console.log('✅ Successfully connected to Supabase');
        } catch (error) {
            this.isConnected = false;
            this.updateConnectionStatus('🔴 Connection failed', 'error');
            console.error('❌ Supabase connection failed:', error);
            throw error;
        }
    }

    updateConnectionStatus(message, status) {
        const statusElement = document.getElementById('dbStatus');
        if (statusElement) {
            statusElement.textContent = message;
            statusElement.className = `status-indicator ${status}`;
        }
    }

    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.showTab(e.target.dataset.tab);
            });
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.altKey) {
                const shortcuts = { '1': 'clock', '2': 'employees', '3': 'reports', '4': 'export' };
                if (shortcuts[e.key]) {
                    e.preventDefault();
                    this.showTab(shortcuts[e.key]);
                }
            }
        });

        // Handle page visibility change
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                this.updateCurrentTime();
                this.updateTodayActivity();
                this.loadEmployees();
            }
        });
    }

    setupRealtimeSubscriptions() {
        // Subscribe to real-time changes in employees table
        this.supabase
            .channel('employees_changes')
            .on('postgres_changes', 
                { event: '*', schema: 'public', table: 'employees' },
                (payload) => {
                    console.log('Employees table changed:', payload);
                    this.loadEmployees();
                }
            )
            .subscribe();

        // Subscribe to real-time changes in time_entries table
        this.supabase
            .channel('time_entries_changes')
            .on('postgres_changes', 
                { event: '*', schema: 'public', table: 'time_entries' },
                (payload) => {
                    console.log('Time entries table changed:', payload);
                    this.loadTimeEntries();
                    this.updateTodayActivity();
                }
            )
            .subscribe();
    }

    showTab(tabName) {
        // Hide all tabs
        document.querySelectorAll('.tab-content').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Remove active class from all nav buttons
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        // Show selected tab
        document.getElementById(tabName).classList.add('active');
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    }

    updateCurrentTime() {
        const now = new Date();
        const options = {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        };
        document.getElementById('currentTime').textContent = now.toLocaleDateString('en-US', options);
    }

    startClock() {
        setInterval(() => this.updateCurrentTime(), 1000);
    }

    async addSampleData() {
        try {
            const sampleEmployees = [
                { id: 'EMP001', name: 'John Doe' },
                { id: 'EMP002', name: 'Jane Smith' },
                { id: 'EMP003', name: 'Mike Johnson' }
            ];
            
            for (const employee of sampleEmployees) {
                await this.addEmployeeToDatabase(employee);
            }
            
            console.log('✅ Sample data added successfully');
        } catch (error) {
            console.error('❌ Failed to add sample data:', error);
        }
    }

    async addEmployeeToDatabase(employee) {
        const { data, error } = await this.supabase
            .from('employees')
            .insert([employee])
            .select();
        
        if (error) throw error;
        return data[0];
    }

    async loadEmployees() {
        try {
            const { data, error } = await this.supabase
                .from('employees')
                .select('*')
                .order('name');
            
            if (error) throw error;
            
            this.employees = data || [];
            this.updateEmployeeUI();
        } catch (error) {
            console.error('❌ Failed to load employees:', error);
            this.showStatus('Failed to load employees', 'error');
        }
    }

    async loadTimeEntries() {
        try {
            const { data, error } = await this.supabase
                .from('time_entries')
                .select('*')
                .order('clock_in', { ascending: false });
            
            if (error) throw error;
            
            this.timeEntries = data || [];
        } catch (error) {
            console.error('❌ Failed to load time entries:', error);
            this.showStatus('Failed to load time entries', 'error');
        }
    }

    updateEmployeeUI() {
        const select = document.getElementById('employeeSelect');
        const employeesList = document.getElementById('employeesList');
        
        // Clear existing options
        select.innerHTML = '<option value="">Select Employee</option>';
        employeesList.innerHTML = '';

        this.employees.forEach(employee => {
            // Add to select dropdown
            const option = document.createElement('option');
            option.value = employee.id;
            option.textContent = `${employee.name} (${employee.id})`;
            select.appendChild(option);

            // Add to employees grid
            const card = this.createEmployeeCard(employee);
            employeesList.appendChild(card);
        });
    }

    createEmployeeCard(employee) {
        const card = document.createElement('div');
        card.className = 'employee-card';
        
        const lastEntry = this.getLastEntryForEmployee(employee.id);
        const isClocked = lastEntry && !lastEntry.clock_out;
        
        card.innerHTML = `
            <div class="employee-name">${employee.name}</div>
            <div class="employee-id">ID: ${employee.id}</div>
            <div class="employee-status ${isClocked ? 'clocked-in' : 'clocked-out'}">
                <span class="status-dot ${isClocked ? 'active' : 'complete'}"></span>
                ${isClocked ? 'Clocked In' : 'Clocked Out'}
            </div>
            ${lastEntry && lastEntry.clock_in ? 
                `<div style="font-size: 0.75rem; color: var(--text-secondary); margin-bottom: 1rem;">
                    Last: ${new Date(lastEntry.clock_in).toLocaleString()}
                </div>` : ''
            }
            <div class="employee-actions">
                <button class="btn btn-danger" onclick="app.removeEmployee('${employee.id}')">
                    Remove
                </button>
            </div>
        `;
        
        return card;
    }

    showAddEmployeeModal() {
        document.getElementById('addEmployeeModal').style.display = 'flex';
        document.getElementById('employeeName').focus();
    }

    closeAddEmployeeModal() {
        document.getElementById('addEmployeeModal').style.display = 'none';
        document.getElementById('employeeName').value = '';
        document.getElementById('employeeId').value = '';
    }

    async addEmployee() {
        const name = document.getElementById('employeeName').value.trim();
        const id = document.getElementById('employeeId').value.trim();

        if (!name || !id) {
            this.showStatus('Please enter both name and employee ID', 'error');
            return;
        }

        try {
            // Check if employee ID already exists
            const { data: existing } = await this.supabase
                .from('employees')
                .select('id')
                .eq('id', id)
                .single();
            
            if (existing) {
                this.showStatus('Employee ID already exists', 'error');
                return;
            }

            // Add employee to database
            const { data, error } = await this.supabase
                .from('employees')
                .insert([{ id, name }])
                .select();
            
            if (error) throw error;
            
            this.closeAddEmployeeModal();
            await this.loadEmployees();
            this.loadReportEmployees();
            this.showStatus('Employee added successfully!', 'success');
        } catch (error) {
            console.error('❌ Failed to add employee:', error);
            this.showStatus('Failed to add employee', 'error');
        }
    }

    async removeEmployee(employeeId) {
        if (confirm('Are you sure you want to remove this employee? This will also remove all their time entries.')) {
            try {
                // Remove employee (time entries will be automatically removed due to CASCADE)
                const { error } = await this.supabase
                    .from('employees')
                    .delete()
                    .eq('id', employeeId);
                
                if (error) throw error;
                
                await this.loadEmployees();
                this.loadReportEmployees();
                this.updateTodayActivity();
                this.showStatus('Employee removed successfully!', 'success');
            } catch (error) {
                console.error('❌ Failed to remove employee:', error);
                this.showStatus('Failed to remove employee', 'error');
            }
        }
    }

    async clockIn() {
        const employeeId = document.getElementById('employeeSelect').value;
        if (!employeeId) {
            this.showStatus('Please select an employee', 'error');
            return;
        }

        try {
            // Check if employee is already clocked in
            const lastEntry = this.getLastEntryForEmployee(employeeId);
            if (lastEntry && !lastEntry.clock_out) {
                this.showStatus('Employee is already clocked in', 'error');
                return;
            }

            // Add clock in entry to database
            const { data, error } = await this.supabase
                .from('time_entries')
                .insert([{
                    id: Date.now(),
                    employee_id: employeeId,
                    clock_in: new Date().toISOString(),
                    clock_out: null,
                    date: new Date().toISOString().split('T')[0]
                }])
                .select();
            
            if (error) throw error;
            
            this.updateTodayActivity();
            await this.loadEmployees();
            this.showStatus('Successfully clocked in!', 'success');
        } catch (error) {
            console.error('❌ Failed to clock in:', error);
            this.showStatus('Failed to clock in', 'error');
        }
    }

    async clockOut() {
        const employeeId = document.getElementById('employeeSelect').value;
        if (!employeeId) {
            this.showStatus('Please select an employee', 'error');
            return;
        }

        try {
            // Find the last clock in entry without clock out
            const lastEntry = this.getLastEntryForEmployee(employeeId);
            if (!lastEntry || lastEntry.clock_out) {
                this.showStatus('Employee is not currently clocked in', 'error');
                return;
            }

            // Update the entry with clock out time
            const { error } = await this.supabase
                .from('time_entries')
                .update({ clock_out: new Date().toISOString() })
                .eq('id', lastEntry.id);
            
            if (error) throw error;
            
            this.updateTodayActivity();
            await this.loadEmployees();
            this.showStatus('Successfully clocked out!', 'success');
        } catch (error) {
            console.error('❌ Failed to clock out:', error);
            this.showStatus('Failed to clock out', 'error');
        }
    }

    getLastEntryForEmployee(employeeId) {
        return this.timeEntries
            .filter(entry => entry.employee_id === employeeId)
            .sort((a, b) => new Date(b.clock_in) - new Date(a.clock_in))[0];
    }

    updateTodayActivity() {
        const today = new Date().toISOString().split('T')[0];
        const todayEntries = this.timeEntries.filter(entry => entry.date === today);
        
        const container = document.getElementById('todayEntries');
        container.innerHTML = '';

        if (todayEntries.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 1rem;">No activity today</p>';
            return;
        }

        todayEntries.forEach(entry => {
            const employee = this.employees.find(emp => emp.id === entry.employee_id);
            const entryDiv = document.createElement('div');
            entryDiv.className = 'entry-item';
            
            const clockInTime = new Date(entry.clock_in).toLocaleTimeString();
            const clockOutTime = entry.clock_out ? new Date(entry.clock_out).toLocaleTimeString() : 'Still clocked in';
            const hours = entry.clock_out ? ((new Date(entry.clock_out) - new Date(entry.clock_in)) / (1000 * 60 * 60)).toFixed(2) : 'In progress';
            
            entryDiv.innerHTML = `
                <div class="entry-info">
                    <h4>${employee ? employee.name : 'Unknown Employee'}</h4>
                    <div class="entry-time">
                        Clock In: ${clockInTime} | Clock Out: ${clockOutTime}
                        ${typeof hours === 'string' && hours !== 'In progress' ? ` | Hours: ${hours}` : ''}
                    </div>
                </div>
                <div class="entry-status">
                    <span class="status-dot ${entry.clock_out ? 'complete' : 'active'}"></span>
                    ${entry.clock_out ? 'Complete' : 'Active'}
                </div>
            `;
            
            container.appendChild(entryDiv);
        });
    }

    loadReportEmployees() {
        const select = document.getElementById('reportEmployee');
        select.innerHTML = '<option value="">All Employees</option>';
        
        this.employees.forEach(employee => {
            const option = document.createElement('option');
            option.value = employee.id;
            option.textContent = employee.name;
            select.appendChild(option);
        });
    }

    updateDateInputs() {
        const period = document.getElementById('reportPeriod').value;
        const customDates = document.getElementById('customDates');
        
        customDates.style.display = period === 'custom' ? 'flex' : 'none';
    }

    async generateReport() {
        const employeeId = document.getElementById('reportEmployee').value;
        const period = document.getElementById('reportPeriod').value;
        
        let startDate, endDate;
        const now = new Date();
        
        if (period === 'week') {
            const firstDay = new Date(now);
            firstDay.setDate(now.getDate() - now.getDay());
            startDate = firstDay;
            endDate = new Date();
        } else if (period === 'month') {
            startDate = new Date(now.getFullYear(), now.getMonth(), 1);
            endDate = new Date();
        } else {
            const startInput = document.getElementById('startDate').value;
            const endInput = document.getElementById('endDate').value;
            if (!startInput || !endInput) {
                this.showStatus('Please select both start and end dates', 'error');
                return;
            }
            startDate = new Date(startInput);
            endDate = new Date(endInput);
            endDate.setHours(23, 59, 59, 999);
        }

        try {
            let query = this.supabase
                .from('time_entries')
                .select(`
                    *,
                    employees!inner(name)
                `)
                .gte('date', startDate.toISOString().split('T')[0])
                .lte('date', endDate.toISOString().split('T')[0]);

            if (employeeId) {
                query = query.eq('employee_id', employeeId);
            }

            const { data: entries, error } = await query;
            
            if (error) throw error;
            
            this.displayReport(entries || [], period, startDate, endDate);
        } catch (error) {
            console.error('❌ Failed to generate report:', error);
            this.showStatus('Failed to generate report', 'error');
        }
    }

    displayReport(entries, period, startDate, endDate) {
        const container = document.getElementById('reportResults');
        
        if (entries.length === 0) {
            container.innerHTML = '<div class="status error">No data found for the selected criteria.</div>';
            return;
        }

        let totalHours = 0;
        const employeeHours = {};
        
        const tableRows = entries.map(entry => {
            const employeeName = entry.employees?.name || 'Unknown';
            const clockIn = new Date(entry.clock_in);
            const clockOut = entry.clock_out ? new Date(entry.clock_out) : null;
            const hours = clockOut ? ((clockOut - clockIn) / (1000 * 60 * 60)).toFixed(2) : 'In Progress';
            
            if (typeof hours !== 'string' || hours !== 'In Progress') {
                const hoursNum = parseFloat(hours);
                totalHours += hoursNum;
                employeeHours[employeeName] = (employeeHours[employeeName] || 0) + hoursNum;
            }

            return `
                <tr>
                    <td>${employeeName}</td>
                    <td>${entry.date}</td>
                    <td>${clockIn.toLocaleTimeString()}</td>
                    <td>${clockOut ? clockOut.toLocaleTimeString() : 'Still In'}</td>
                    <td>${hours}</td>
                </tr>
            `;
        }).join('');

        // Create employee summary
        const employeeSummary = Object.entries(employeeHours)
            .map(([name, hours]) => `<li>${name}: ${hours.toFixed(2)} hours</li>`)
            .join('');

        const periodLabel = period === 'custom' ? 
            `${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()}` :
            period.charAt(0).toUpperCase() + period.slice(1);

        container.innerHTML = `
            <div class="report-summary">
                <h3>Report for ${periodLabel}</h3>
                <p><strong>Total Hours: ${totalHours.toFixed(2)}</strong></p>
                <p><strong>Total Entries: ${entries.length}</strong></p>
                ${employeeSummary ? `<details><summary><strong>Hours by Employee</strong></summary><ul>${employeeSummary}</ul></details>` : ''}
            </div>
            <table class="report-table">
                <thead>
                    <tr>
                        <th>Employee</th>
                        <th>Date</th>
                        <th>Clock In</th>
                        <th>Clock Out</th>
                        <th>Hours</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRows}
                </tbody>
            </table>
        `;
    }

    async exportToJSON() {
        try {
            const data = {
                employees: this.employees,
                timeEntries: this.timeEntries,
                exportDate: new Date().toISOString(),
                version: "2.0",
                database: "Supabase"
            };
            
            this.downloadFile(
                new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
                `timeclock_data_${new Date().toISOString().split('T')[0]}.json`
            );
            
            this.showExportResult('Data exported to JSON successfully!');
        } catch (error) {
            console.error('❌ Export failed:', error);
            this.showStatus('Export failed', 'error');
        }
    }

    async exportToCSV() {
        try {
            const csvData = this.timeEntries.map(entry => {
                const employee = this.employees.find(emp => emp.id === entry.employee_id);
                const clockIn = new Date(entry.clock_in);
                const clockOut = entry.clock_out ? new Date(entry.clock_out) : null;
                const hours = clockOut ? ((clockOut - clockIn) / (1000 * 60 * 60)).toFixed(2) : '';
                
                return [
                    employee ? employee.name : 'Unknown',
                    entry.employee_id,
                    entry.date,
                    clockIn.toISOString(),
                    clockOut ? clockOut.toISOString() : '',
                    hours
                ].map(field => `"${field}"`).join(',');
            });
            
            const header = 'Employee Name,Employee ID,Date,Clock In,Clock Out,Hours';
            const csv = [header, ...csvData].join('\n');
            
            this.downloadFile(
                new Blob([csv], { type: 'text/csv' }),
                `timeclock_data_${new Date().toISOString().split('T')[0]}.csv`
            );
            
            this.showExportResult('Data exported to CSV successfully!');
        } catch (error) {
            console.error('❌ Export failed:', error);
            this.showStatus('Export failed', 'error');
        }
    }

    generateSQLScript() {
        const timestamp = new Date().toISOString();
        let sql = `-- TimeClock Pro Database Schema (Supabase)
-- Generated on ${timestamp}
-- This is a read-only export of your current database

-- Your database is already set up in Supabase!
-- This script shows the current structure:

-- Employees Table Structure
-- CREATE TABLE employees (
--     id VARCHAR(50) PRIMARY KEY,
--     name VARCHAR(255) NOT NULL,
--     created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
-- );

-- Time Entries Table Structure
-- CREATE TABLE time_entries (
--     id BIGINT PRIMARY KEY,
--     employee_id VARCHAR(50) REFERENCES employees(id) ON DELETE CASCADE,
--     clock_in TIMESTAMP WITH TIME ZONE NOT NULL,
--     clock_out TIMESTAMP WITH TIME ZONE,
--     date DATE NOT NULL,
--     created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
-- );

-- Current Data Export (${timestamp})
-- Employees: ${this.employees.length}
-- Time Entries: ${this.timeEntries.length}

-- Your app is connected to: ${this.supabaseUrl}
-- Database is live and syncing in real-time!
`;

        this.downloadFile(
            new Blob([sql], { type: 'text/sql' }),
            `timeclock_supabase_status_${new Date().toISOString().split('T')[0]}.sql`
        );
        
        this.showExportResult('Supabase status exported successfully!');
    }

    downloadFile(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    showExportResult(message) {
        document.getElementById('exportResults').innerHTML = `
            <div class="status success">${message}</div>
        `;
        
        setTimeout(() => {
            const alertElement = document.querySelector('#exportResults .status');
            if (alertElement) {
                alertElement.style.opacity = '0';
                alertElement.style.transition = 'opacity 0.5s ease';
                setTimeout(() => {
                    document.getElementById('exportResults').innerHTML = '';
                }, 500);
            }
        }, 3000);
    }

    showStatus(message, type) {
        const statusDiv = document.getElementById('status');
        statusDiv.className = `status ${type}`;
        statusDiv.textContent = message;
        statusDiv.style.display = 'block';
        
        setTimeout(() => {
            statusDiv.style.opacity = '0';
            statusDiv.style.transition = 'opacity 0.5s ease';
            setTimeout(() => {
                statusDiv.style.display = 'none';
                statusDiv.style.opacity = '1';
                statusDiv.style.transition = '';
            }, 500);
        }, 3000);
    }
}

// Global functions for HTML onclick handlers
function showTab(tabName) { app.showTab(tabName); }
function clockIn() { app.clockIn(); }
function clockOut() { app.clockOut(); }
function addEmployee() { app.addEmployee(); }
function removeEmployee(id) { app.removeEmployee(id); }
function showAddEmployeeModal() { app.showAddEmployeeModal(); }
function closeAddEmployeeModal() { app.closeAddEmployeeModal(); }
function updateDateInputs() { app.updateDateInputs(); }
function generateReport() { app.generateReport(); }
function exportToJSON() { app.exportToJSON(); }
function exportToCSV() { app.exportToCSV(); }
function generateSQLScript() { app.generateSQLScript(); }

// Initialize the application
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new TimeClockApp();
});
