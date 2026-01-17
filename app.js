/**
 * ProTasker Logic
 * Handles state, local storage, and DOM manipulation.
 */

// State
let tasks = [];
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

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    loadTasks();
    renderDate();
    initEventListeners();
});

// Event Listeners
function initEventListeners() {
    todoForm.addEventListener('submit', handleAddTask);
    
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

// Date Display
function renderDate() {
    const options = { weekday: 'long', month: 'long', day: 'numeric' };
    const today = new Date();
    dateDisplay.textContent = today.toLocaleDateString('en-US', options);
}

// Core Logic
function handleAddTask(e) {
    e.preventDefault();
    const text = taskInput.value.trim();
    
    if (text) {
        const newTask = {
            id: Date.now(),
            text: text,
            completed: false,
            createdAt: new Date().toISOString()
        };
        
        tasks.unshift(newTask); // Add to top
        saveTasks();
        renderTasks();
        taskInput.value = '';
    }
}

function toggleTask(id) {
    tasks = tasks.map(task => 
        task.id === id ? { ...task, completed: !task.completed } : task
    );
    saveTasks();
    renderTasks();
}

function deleteTask(id) {
    const item = document.querySelector(`.todo-item[data-id="${id}"]`);
    if (item) {
        // Add fade out animation class
        item.classList.add('fade-out');
        
        // Wait for animation to finish before removing from state
        item.addEventListener('animationend', () => {
            tasks = tasks.filter(task => task.id !== id);
            saveTasks();
            renderTasks();
        }, { once: true });
    } else {
        // Fallback if DOM element not found
        tasks = tasks.filter(task => task.id !== id);
        saveTasks();
        renderTasks();
    }
}

function clearCompleted() {
    tasks = tasks.filter(task => !task.completed);
    saveTasks();
    renderTasks();
}

// Persistence
function saveTasks() {
    localStorage.setItem('proTasker_tasks', JSON.stringify(tasks));
}

function loadTasks() {
    const stored = localStorage.getItem('proTasker_tasks');
    if (stored) {
        tasks = JSON.parse(stored);
    }
    renderTasks();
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
        
        // Efficient rendering using map and join, but we want to preserve animation for new items?
        // Simple re-render is easier for this level of complexity. 
        // For production apps, we'd do DOM diffing, but innerHTML is fine here.
        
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
