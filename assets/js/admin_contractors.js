// Load contractor details and repair history
document.addEventListener('DOMContentLoaded', function () {
    const body = document.getElementById('contractorBody');
    const message = document.getElementById('contractorStatus');
    const refresh = document.getElementById('refreshContractors');
    const dialog = document.getElementById('historyDialog');
    const historyBody = document.getElementById('historyBody');

    // Contractor service descriptions (UI labels)
    const serviceScopes = {
        'UCSI Campus Rapid Maintenance Team': 'Emergency pothole repair, road patching & urgent surface maintenance',
        'Klang Valley Road Repair Sdn Bhd': 'General road maintenance and campus safety support',
        'UCSI Grounds & Tree Trimming Services': 'Fallen tree removal, road blockage clearing & campus ground safety',
        'FloodGuard Drainage Services': 'General road maintenance and campus safety support',
        'UCSI Electrical & Lighting Services': 'General road maintenance and campus safety support'
    };

    // CSS classes for report status
    const statusClasses = {
        'pending approval': 'status-pending',
        'assigned': 'status-assigned',
        'in progress': 'status-progress',
        'resolved': 'status-resolved',
        'invalid': 'status-invalid'
    };

    // Create table cell
    function cell(row, value) {
        const td = document.createElement('td');
        td.textContent = value ?? '-';
        row.appendChild(td);
        return td;
    }

    // Create status badge
    function badge(row, value, cssClass) {
        const td = cell(row, '');
        const span = document.createElement('span');
        span.className = 'status-badge ' + cssClass;
        span.textContent = value;
        td.appendChild(span);
    }

    // Display message when table is empty
    function empty(tableBody, columns, text) {
        const row = document.createElement('tr');
        const td = cell(row, text);
        td.colSpan = columns;
        td.className = 'empty-state';
        tableBody.appendChild(row);
    }

    // Display contractor task history
    function showHistory(company) {
        document.getElementById('historyTitle').textContent =
            company.company_name + ' — Task History';

        document.getElementById('historySummary').textContent =
            company.active_tasks + ' active · ' + company.completed_tasks + ' resolved';

        historyBody.replaceChildren();

        if (!company.history.length) {
            empty(historyBody, 5, 'No assigned reports yet.');
        }

        company.history.forEach(report => {
            const row = document.createElement('tr');

            cell(row, '#' + report.id);
            cell(row, report.category);
            cell(row, report.description || '-');
            badge(row, report.status.replace(/\b\w/g, c => c.toUpperCase()),
                statusClasses[report.status] || '');
            cell(row, report.created_at);

            historyBody.appendChild(row);
        });

        dialog.showModal();
    }

    // Display contractor details and workload
    function render(companies) {
        body.replaceChildren();

        if (!companies.length) {
            empty(body, 6, 'No contractors available.');
        }

        companies.forEach(company => {
            const row = document.createElement('tr');

            cell(row, '#CON-' + String(company.id).padStart(3, '0'));
            cell(row, company.company_name);
            cell(row, serviceScopes[company.company_name] || 'Service scope not specified');

            badge(row, company.active_tasks + ' Active', 'status-assigned');
            badge(row, company.completed_tasks + ' Resolved', 'status-resolved');

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'view-report-btn';
            button.textContent = 'View';
            button.setAttribute('aria-label', 'View history for ' + company.company_name);
            button.addEventListener('click', () => showHistory(company));

            cell(row, '').appendChild(button);
            body.appendChild(row);
        });
    }

    // Fetch contractor data from API
    async function load() {
        refresh.disabled = true;
        message.textContent = 'Loading contractors...';
        body.replaceChildren();

        try {
            const response = await fetch('../api/admin_contractors.php', {
                cache: 'no-store'
            });

            // Redirect unauthorized users
            if (response.status === 401 || response.status === 403) {
                window.location.href = '../login.html';
                return;
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || 'Unable to load contractors.');
            }

            document.getElementById('contractorAdminName').textContent = data.username;

            render(data.companies);

            message.textContent = 'Showing ' + data.companies.length + ' contractor(s).';
            document.body.classList.remove('auth-pending');

        } catch (error) {
            document.body.classList.remove('auth-pending');
            message.textContent = 'Unable to load contractors. ' + error.message;
            console.error(error);

        } finally {
            refresh.disabled = false;
        }
    }

    // Handle close and refresh buttons
    document.getElementById('closeHistory').addEventListener('click', () => dialog.close());
    refresh.addEventListener('click', load);

    // Load data when page opens
    load();
});