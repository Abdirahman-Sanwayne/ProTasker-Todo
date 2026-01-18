/**
 * ProTasker Logic
 * Handles state, Supabase integration, and DOM manipulation.
 */

// SUPABASE CONFIGURATION
// TODO: REPLACE 'YOUR_SUPABASE_ANON_KEY' WITH YOUR ACTUAL KEY from Project Settings > API
const supabaseUrl = 'https://igirprchlankaybstygf.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlnaXJwcmNobGFua2F5YnN0eWdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg2MTY3MjUsImV4cCI6MjA4NDE5MjcyNX0.xeQYhkfYx0KI-ZR7R1KV7y0qbXQaDHgiyLdPf-sm0QA';
const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

// State
let tasks = [];
let user = null;
let filterMode = 'all';

// DOM Elements
const taskInput = document.getElementById('taskInput');
const todoForm = document.getElementById('todoForm');
const todoList = document.getElementById('todoList');
const emptyState = document.getElementById('emptyState');
const itemsLeftLabel = document.getElementById('itemsLeft');
const clearCompletedBtn = document.getElementById('clearCompleted');
const filterBtns = document.querySelectorAll('.filter-btn');
const dateDisplay = document.getElementById('dateDisplay');

// Date Display
function renderDate() {
    const options = { weekday: 'long', month: 'long', day: 'numeric' };
    const today = new Date();
    dateDisplay.textContent = today.toLocaleDateString('en-US', options);
}

// Auth Elements
const authOverlay = document.getElementById('authOverlay');
const authForm = document.getElementById('authForm');
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');

const phoneInput = document.getElementById('phoneInput');
const phoneGroup = document.getElementById('phoneGroup');
const otpInput = document.getElementById('otpInput');
const otpGroup = document.getElementById('otpGroup');
const authSubmitText = document.getElementById('authSubmitText');
const authMessage = document.getElementById('authMessage');
const authTabs = document.querySelectorAll('.auth-tab');
const resendBtn = document.getElementById('resendBtn');
let signupEmail = '';
let signupPhone = '';
let isVerifying = false;

const userSection = document.getElementById('userSection');
const userEmailDisplay = document.getElementById('userEmail');
const logoutBtn = document.getElementById('logoutBtn');
const adminBtn = document.getElementById('adminBtn');

// Admin Elements
const adminDashboard = document.getElementById('adminDashboard');
const closeDashboardBtn = document.getElementById('closeDashboardBtn');
const userList = document.getElementById('userList');

let authMode = 'signin'; // 'signin' or 'signup'

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    // Check initial session
    supabaseClient.auth.getSession().then(({ data: { session } }) => {
        handleSession(session);
    });

    // Listen for auth changes
    supabaseClient.auth.onAuthStateChange((_event, session) => {
        handleSession(session);
    });

    renderDate();
    initEventListeners();
});

// Event Listeners
function initEventListeners() {
    todoForm.addEventListener('submit', handleAddTask);
    authForm.addEventListener('submit', handleAuthSubmit);
    logoutBtn.addEventListener('click', handleLogout);
    resendBtn.addEventListener('click', handleResend);

    // Auth Tabs
    authTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            authTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            authMode = tab.dataset.tab;

            if (authMode === 'signup') {
                phoneGroup.classList.remove('hidden');
                authSubmitText.textContent = 'Sign Up';
                phoneInput.required = false; // Phone is optional profile data
                // Reset Verify State
                isVerifying = false;
                otpGroup.classList.add('hidden');
                emailInput.closest('.input-group').classList.remove('hidden');
                passwordInput.closest('.input-group').classList.remove('hidden');
            } else {
                phoneGroup.classList.add('hidden');
                authSubmitText.textContent = 'Sign In';
                phoneInput.required = false;
                // Reset Verify State
                isVerifying = false;
                otpGroup.classList.add('hidden');
                emailInput.closest('.input-group').classList.remove('hidden');
                passwordInput.closest('.input-group').classList.remove('hidden');
            }
            authMessage.textContent = '';
            resendBtn.classList.add('hidden');
        });
    });

    // Admin Dashboard
    adminBtn.addEventListener('click', () => {
        adminDashboard.classList.remove('hidden');
        loadAllUsers();
    });

    closeDashboardBtn.addEventListener('click', () => {
        adminDashboard.classList.add('hidden');
    });

    // Delegation for delete and check
    todoList.addEventListener('click', (e) => {
        const item = e.target.closest('.todo-item');
        if (!item) return;

        const id = parseInt(item.dataset.id);

        if (e.target.closest('.delete-btn')) {
            deleteTask(id);
        } else if (e.target.closest('.checkbox-animate')) {
            toggleTask(id);
        }
    });

    clearCompletedBtn.addEventListener('click', clearCompleted);

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Update active state
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Set filter mode
            filterMode = btn.dataset.filter;
            renderTasks();
        });
    });
}

// Auth Logic
async function handleSession(session) {
    user = session?.user ?? null;

    if (user) {
        authOverlay.classList.remove('visible');
        userSection.classList.remove('hidden');
        userEmailDisplay.textContent = user.email;
        loadTasks();
        checkUserRole(user.id);
    } else {
        authOverlay.classList.add('visible');
        userSection.classList.add('hidden');
        adminBtn.classList.add('hidden');
        userEmailDisplay.textContent = '';
        tasks = [];
        renderTasks();
    }
}

async function checkUserRole(userId) {
    try {
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('role')
            .eq('id', userId)
            .single();

        if (data && data.role === 'admin') {
            adminBtn.classList.remove('hidden');
        } else {
            adminBtn.classList.add('hidden');
        }
    } catch (err) {
        console.error('Error fetching role:', err);
    }
}

async function updateUserProfile(userId, phone, email) {
    try {
        const { error } = await supabaseClient
            .from('profiles')
            .update({
                phone: phone,
                email: email
            })
            .eq('id', userId);

        if (error) {
            console.error('Error updating profile:', error);
        }
    } catch (err) {
        console.error('Unexpected error updating profile:', err);
    }
}

async function handleAuthSubmit(e) {
    e.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();
    const phone = phoneInput.value.trim();

    authMessage.textContent = 'Processing...';

    // Sign up / Sign in
    if (authMode === 'signup') {
        if (!email) {
            authMessage.textContent = 'Email is required.';
            authMessage.style.color = '#ff6b6b';
            return;
        }

        // Sign Up with Email + Password
        const { data, error } = await supabaseClient.auth.signUp({
            email: email,
            password: password,
            options: {
                data: {
                    phone: phone
                }
            }
        });

        if (error) {
            authMessage.textContent = error.message;
            authMessage.style.color = '#ff6b6b';
        } else if (data.session) {
            // Already fully verified (e.g., email confirmation disabled)
            await updateUserProfile(data.user.id, phone, email);
            authMessage.textContent = 'Success! Signing you in...';
            authMessage.style.color = '#51cf66';
        } else if (data.user) {
            // User created, may need email confirmation
            authMessage.textContent = 'Account created! Check your email to confirm your account.';
            authMessage.style.color = '#51cf66';
        }
    } else {
        // Sign In
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) {
            authMessage.textContent = error.message;
            authMessage.style.color = '#ff6b6b';
        } else {
            authMessage.textContent = '';
        }
    }
}

async function handleLogout() {
    const { error } = await supabaseClient.auth.signOut();
    if (error) console.error('Error logging out:', error);
}

async function handleResend() {
    if (!signupPhone) return;

    resendBtn.textContent = 'Sending...';
    resendBtn.disabled = true;

    const { error } = await supabaseClient.auth.signInWithOtp({
        phone: signupPhone
    });

    if (error) {
        authMessage.textContent = 'Error resending: ' + error.message;
        authMessage.style.color = '#ff6b6b';
        resendBtn.textContent = 'Try Resend Again';
        resendBtn.disabled = false;
    } else {
        authMessage.textContent = 'Code resent!';
        authMessage.style.color = '#51cf66';
        resendBtn.textContent = 'SMS Sent';
    }
}

// Admin Logic
async function loadAllUsers() {
    userList.innerHTML = '<p style="color:var(--color-text-muted)">Loading users...</p>';

    try {
        // Admins can see all profiles via RLS
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .order('email', { ascending: true });

        if (error) throw error;

        userList.innerHTML = data.map(profile => `
            <li class="user-item">
                <div class="user-info">
                    <span class="user-username">${escapeHtml(profile.email || 'No Email')}</span>
                    <span style="font-size:0.8rem; color:var(--color-text-muted)">ID: ${profile.id}</span>
                </div>
                <div style="display:flex; align-items:center;">
                    <span class="user-role-badge ${profile.role === 'admin' ? 'admin' : ''}">${profile.role}</span>
                </div>
            </li>
        `).join('');

    } catch (err) {
        console.error('Error loading users:', err);
        userList.innerHTML = '<p style="color:#ff6b6b">Failed to load users. Are you sure you are an admin?</p>';
    }
}

// Core Logic

async function loadTasks() {
    try {
        const { data, error } = await supabaseClient
            .from('tasks')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        tasks = data || [];
        renderTasks();
    } catch (error) {
        console.error('Error loading tasks:', error);
        // Fallback or alert? For now silent fail or console log
        // Maybe show an alert if key is missing
        if (error.message.includes('apikey')) {
            alert('Please check your app.js and set the correct Supabase API Key!');
        }
    }
}

async function handleAddTask(e) {
    e.preventDefault();
    const text = taskInput.value.trim();

    if (text) {
        const newTask = {
            id: Date.now(), // Keeping strict number ID as per plan, though Supabase could handle it
            text: text,
            completed: false,
            created_at: new Date().toISOString(),
            user_id: user.id
        };

        // Optimistic update
        tasks.unshift(newTask);
        renderTasks();
        taskInput.value = '';

        try {
            const { error } = await supabaseClient
                .from('tasks')
                .insert([newTask]);

            if (error) {
                console.error('Error adding task:', error);
                // Rollback
                tasks = tasks.filter(t => t.id !== newTask.id);
                renderTasks();
                alert('Failed to add task to database.');
            }
        } catch (err) {
            console.error('Unexpected error:', err);
        }
    }
}

async function toggleTask(id) {
    // Find task
    const taskIndex = tasks.findIndex(t => t.id === id);
    if (taskIndex === -1) return;

    const oldTask = tasks[taskIndex];
    const newStatus = !oldTask.completed;

    // Optimistic update
    const updatedTasks = [...tasks];
    updatedTasks[taskIndex] = { ...oldTask, completed: newStatus };
    tasks = updatedTasks;
    renderTasks();

    try {
        const { error } = await supabaseClient
            .from('tasks')
            .update({ completed: newStatus })
            .eq('id', id);

        if (error) throw error;
    } catch (error) {
        console.error('Error toggling task:', error);
        // Rollback
        tasks[taskIndex] = oldTask;
        renderTasks();
        alert('Failed to update task.');
    }
}

async function deleteTask(id) {
    const item = document.querySelector(`.todo-item[data-id="${id}"]`);

    // Optimistic removal (keep animation logic?)
    // To keep animation we have to wait a bit before removing from DOM/State
    // But for DB sync we should probably start the request.

    if (item) {
        item.classList.add('fade-out');

        // Wait for animation
        item.addEventListener('animationend', async () => {
            // Remove from state
            const previousTasks = [...tasks];
            tasks = tasks.filter(task => task.id !== id);
            renderTasks();

            // DB Call
            try {
                const { error } = await supabaseClient
                    .from('tasks')
                    .delete()
                    .eq('id', id);

                if (error) throw error;
            } catch (error) {
                console.error('Error deleting task:', error);
                // Rollback
                tasks = previousTasks;
                renderTasks();
                alert('Failed to delete task.');
            }
        }, { once: true });
    }
}

async function clearCompleted() {
    const completedTasks = tasks.filter(t => t.completed);
    if (completedTasks.length === 0) return;

    const previousTasks = [...tasks];

    // Optimistic
    tasks = tasks.filter(task => !task.completed);
    renderTasks();

    try {
        // Delete all completed
        // Supabase doesn't support 'in' with delete easily in one chained call widely known without looking up specific syntax, 
        // but .in('id', [ids]) works.
        const ids = completedTasks.map(t => t.id);
        const { error } = await supabaseClient
            .from('tasks')
            .delete()
            .in('id', ids);

        if (error) throw error;

    } catch (error) {
        console.error('Error clearing completed:', error);
        tasks = previousTasks;
        renderTasks();
    }
}

// Rendering
function renderTasks() {
    // Filter tasks
    let filteredTasks = tasks;
    if (filterMode === 'active') {
        filteredTasks = tasks.filter(t => !t.completed);
    } else if (filterMode === 'completed') {
        filteredTasks = tasks.filter(t => t.completed);
    }

    // Update Empty State
    if (filteredTasks.length === 0) {
        emptyState.classList.remove('hidden');
        todoList.innerHTML = '';
    } else {
        emptyState.classList.add('hidden');

        todoList.innerHTML = filteredTasks.map(task => `
            <li class="todo-item ${task.completed ? 'completed' : ''}" data-id="${task.id}">
                <div class="checkbox-animate">
                    <span class="material-icons-round check-icon">check</span>
                </div>
                <span class="task-text">${escapeHtml(task.text)}</span>
                <button class="delete-btn" aria-label="Delete Task">
                    <span class="material-icons-round">delete_outline</span>
                </button>
            </li>
        `).join('');
    }

    updateStats();
}

function updateStats() {
    const activeCount = tasks.filter(t => !t.completed).length;
    itemsLeftLabel.textContent = `${activeCount} item${activeCount !== 1 ? 's' : ''} left`;
}

// Utilities
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
