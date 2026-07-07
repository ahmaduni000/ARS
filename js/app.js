/* =============================================
   AIRLINE RESERVATION SYSTEM - App Module
   Global functions, navigation, notifications
   ============================================= */

const App = (function () {
    'use strict';

    // --- DOM Ready ---
    function init() {
        setupSidebar();
        setupNotifications();
        setupGlobalSearch();
        updateActiveNav();
        loadNotificationsMenu();
    }

    // --- Sidebar Toggle ---
    function setupSidebar() {
        const toggle = document.getElementById('sidebarToggle');
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');
        const closeBtn = document.getElementById('sidebarClose');

        if (toggle) {
            toggle.addEventListener('click', function (e) {
                e.preventDefault();
                sidebar.classList.toggle('open');
                if (overlay) overlay.classList.toggle('open');
            });
        }

        if (overlay) {
            overlay.addEventListener('click', function () {
                sidebar.classList.remove('open');
                overlay.classList.remove('open');
            });
        }

        if (closeBtn) {
            closeBtn.addEventListener('click', function () {
                sidebar.classList.remove('open');
                if (overlay) overlay.classList.remove('open');
            });
        }
    }

    // --- Active Navigation ---
    function updateActiveNav() {
        const currentPage = window.location.pathname.split('/').pop() || 'index.html';
        const links = document.querySelectorAll('.sidebar-menu a');
        links.forEach(link => {
            const href = link.getAttribute('href');
            if (href === currentPage) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });

        // Update page title in navbar
        const pageTitle = document.querySelector('.navbar-left h4');
        if (pageTitle) {
            const activeLink = document.querySelector('.sidebar-menu a.active');
            if (activeLink) {
                pageTitle.textContent = activeLink.textContent.trim();
            }
        }
    }

    // --- Notification System ---
    function setupNotifications() {
        const notifBtn = document.getElementById('notifBtn');
        const notifDropdown = document.getElementById('notifDropdown');
        const clearBtn = document.getElementById('clearNotif');

        if (notifBtn && notifDropdown) {
            notifBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                notifDropdown.classList.toggle('open');
            });

            document.addEventListener('click', function () {
                notifDropdown.classList.remove('open');
            });

            notifDropdown.addEventListener('click', function (e) {
                e.stopPropagation();
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', function () {
                Storage.clearNotifications();
                loadNotificationsMenu();
                showToast('Notifications cleared', 'info');
            });
        }
    }

    function loadNotificationsMenu() {
        const container = document.getElementById('notifList');
        const badge = document.getElementById('notifBadge');
        const notifCount = document.getElementById('notifCount');

        if (!container) return;

        const notifications = Storage.getNotifications();
        const unread = notifications.filter(n => !n.read).length;

        if (badge) badge.textContent = unread;
        if (notifCount) notifCount.textContent = unread;

        if (notifications.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="padding: 20px;">
                    <i class="fas fa-bell" style="font-size: 24px;"></i>
                    <p style="font-size: 13px;">No notifications</p>
                </div>
            `;
            return;
        }

        let html = '';
        notifications.slice(0, 10).forEach(n => {
            const iconMap = {
                success: 'fa-check-circle',
                error: 'fa-exclamation-circle',
                warning: 'fa-exclamation-triangle',
                info: 'fa-info-circle'
            };
            html += `
                <div class="notif-item ${n.read ? 'read' : ''}" onclick="App.markNotifRead(${n.id})">
                    <i class="fas ${iconMap[n.type] || iconMap.info}" style="color: var(--${n.type === 'error' ? 'danger' : n.type === 'warning' ? 'accent' : n.type === 'success' ? 'success' : 'secondary'});"></i>
                    <div>
                        <p>${n.message}</p>
                        <small>${n.date}</small>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    function addNotification(message, type) {
        Storage.addNotification(message, type);
        loadNotificationsMenu();
        showToast(message, type);
    }

    function markNotifRead(id) {
        Storage.markNotificationRead(id);
        loadNotificationsMenu();
    }

    // --- Toast Messages ---
    function showToast(message, type = 'info', duration = 4000) {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <i class="fas ${icons[type] || icons.info}"></i>
            <span>${message}</span>
            <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            if (toast.parentElement) {
                toast.style.opacity = '0';
                toast.style.transform = 'translateX(100px)';
                toast.style.transition = 'all 0.3s ease';
                setTimeout(() => toast.remove(), 300);
            }
        }, duration);
    }

    // --- Global Search ---
    function setupGlobalSearch() {
        const searchInput = document.getElementById('globalSearch');
        if (!searchInput) return;

        searchInput.addEventListener('keyup', function (e) {
            if (e.key === 'Enter') {
                const query = this.value.trim();
                if (query) {
                    // Redirect to flights page with search
                    window.location.href = `flights.html?search=${encodeURIComponent(query)}`;
                }
            }
        });
    }

    // --- Form Validation ---
    function validateForm(formElement) {
        const inputs = formElement.querySelectorAll('[required]');
        let isValid = true;

        inputs.forEach(input => {
            const errorText = input.parentElement.querySelector('.error-text');
            if (!input.value.trim()) {
                input.parentElement.classList.add('error');
                if (errorText) errorText.style.display = 'block';
                isValid = false;
            } else {
                input.parentElement.classList.remove('error');
                if (errorText) errorText.style.display = 'none';
            }

            // Email validation
            if (input.type === 'email' && input.value.trim()) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(input.value.trim())) {
                    input.parentElement.classList.add('error');
                    if (errorText) {
                        errorText.textContent = 'Please enter a valid email';
                        errorText.style.display = 'block';
                    }
                    isValid = false;
                }
            }

            // Phone validation
            if (input.name === 'phone' && input.value.trim()) {
                const phoneRegex = /^[\d\s\+\-\(\)]{7,}$/;
                if (!phoneRegex.test(input.value.trim())) {
                    input.parentElement.classList.add('error');
                    if (errorText) {
                        errorText.textContent = 'Please enter a valid phone number';
                        errorText.style.display = 'block';
                    }
                    isValid = false;
                }
            }
        });

        return isValid;
    }

    // --- Get URL Parameters ---
    function getUrlParams() {
        const params = new URLSearchParams(window.location.search);
        const obj = {};
        for (const [key, value] of params) {
            obj[key] = value;
        }
        return obj;
    }

    // --- Format Currency ---
    function formatCurrency(amount) {
        return new Intl.NumberFormat('en-PK', {
            style: 'currency',
            currency: 'PKR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(amount).replace('PKR', 'Rs.');
    }

    function formatCurrencyUSD(amount) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(amount);
    }

    // --- Format Date ---
    function formatDate(dateStr) {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', options);
    }

    // --- Format Time for Display ---
    function formatTime(timeStr) {
        const [hours, minutes] = timeStr.split(':');
        const h = parseInt(hours);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const hour12 = h % 12 || 12;
        return `${hour12}:${minutes} ${ampm}`;
    }

    // --- Export Data as CSV ---
    function exportToCSV(data, filename) {
        if (!data || data.length === 0) {
            showToast('No data to export', 'warning');
            return;
        }

        const headers = Object.keys(data[0]);
        let csv = headers.join(',') + '\n';

        data.forEach(row => {
            const values = headers.map(h => {
                let val = row[h] || '';
                if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
                    val = '"' + val.replace(/"/g, '""') + '"';
                }
                return val;
            });
            csv += values.join(',') + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename + '.csv';
        link.click();
        URL.revokeObjectURL(link.href);
    }

    // --- Print Element ---
    function printElement(elementId) {
        const content = document.getElementById(elementId);
        if (!content) return;

        const win = window.open('', '', 'width=800,height=600');
        win.document.write(`
            <html>
                <head>
                    <title>Print</title>
                    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
                    <style>
                        body { font-family: 'Poppins', sans-serif; padding: 20px; }
                        table { width: 100%; border-collapse: collapse; }
                        th, td { padding: 8px 12px; border: 1px solid #ddd; text-align: left; }
                        th { background: #f5f5f5; }
                        @media print { body { padding: 0; } }
                    </style>
                </head>
                <body>${content.innerHTML}</body>
            </html>
        `);
        win.document.close();
        setTimeout(() => {
            win.print();
        }, 500);
    }

    // --- Public API ---
    return {
        init,
        showToast,
        addNotification,
        markNotifRead,
        loadNotificationsMenu,
        validateForm,
        getUrlParams,
        formatCurrency,
        formatCurrencyUSD,
        formatDate,
        formatTime,
        exportToCSV,
        printElement
    };
})();

// --- Initialize on DOM Ready ---
document.addEventListener('DOMContentLoaded', function () {
    App.init();
});
