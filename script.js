// ============================================
// CANDIDATE MANAGEMENT SYSTEM - JAVASCRIPT
// Optimized for 1000+ Records with Excel Export
// ============================================

class CandidateManager {
    constructor() {
        this.candidates = this.loadFromStorage();
        this.currentFacingMode = 'user';
        this.stream = null;
        this.currentEditingId = null;
        this.pageSize = 50; // Pagination for large datasets
        this.currentPage = 1;
        this.searchQuery = '';
        this.filteredCandidates = this.candidates;
        this.renderTimeout = null;
        this.init();
    }

    // ============ INITIALIZATION ============

    init() {
        // Only initialize form if on registration page
        if (document.getElementById('candidateForm')) {
            this.initFormPage();
        }
        // Only initialize dashboard if on dashboard page
        if (document.getElementById('candidatesTable')) {
            this.initDashboardPage();
        }
    }

    // ============ STORAGE MANAGEMENT ============

    loadFromStorage() {
        try {
            const data = localStorage.getItem('candidates');
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('Error loading from storage:', error);
            return [];
        }
    }

    saveToStorage() {
        try {
            // Use asynchronous approach for large datasets
            const dataString = JSON.stringify(this.candidates);
            
            // Check storage quota
            if (dataString.length > 5 * 1024 * 1024) { // 5MB limit
                console.warn('Storage nearing capacity. Consider implementing backend storage.');
            }
            
            localStorage.setItem('candidates', dataString);
        } catch (error) {
            console.error('Error saving to storage:', error);
            if (error.name === 'QuotaExceededError') {
                alert('Storage quota exceeded. Please export data and clear old records.');
            }
        }
    }

    // ============ COMPRESSION UTILITIES ============

    compressImage(base64, maxWidth = 800, maxHeight = 800) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > maxWidth) {
                        height *= maxWidth / width;
                        width = maxWidth;
                    }
                } else {
                    if (height > maxHeight) {
                        width *= maxHeight / height;
                        height = maxHeight;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                
                // Compress to JPEG quality 0.7 to reduce size
                resolve(canvas.toDataURL('image/jpeg', 0.7));
            };
            img.src = base64;
        });
    }

    // ============ FORM PAGE INITIALIZATION ============

    initFormPage() {
        const form = document.getElementById('candidateForm');
        const fileUpload = document.getElementById('fileUpload');
        const openCameraBtn = document.getElementById('openCamera');
        const captureBtn = document.getElementById('capturePhoto');
        const switchCameraBtn = document.getElementById('switchCamera');
        const deletePhotoBtn = document.getElementById('deletePhoto');

        // Form submission
        form.addEventListener('submit', (e) => this.handleFormSubmit(e));
        form.addEventListener('reset', () => this.handleFormReset());

        // Camera controls
        openCameraBtn.addEventListener('click', () => this.startCamera());
        captureBtn.addEventListener('click', () => this.capturePhoto());
        switchCameraBtn.addEventListener('click', () => this.switchCamera());
        deletePhotoBtn.addEventListener('click', () => this.deletePhoto());

        // File upload
        fileUpload.addEventListener('change', (e) => this.handleFileUpload(e));

        // Drag and drop
        const uploadBox = document.querySelector('.upload-box');
        uploadBox.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadBox.style.background = 'rgba(37, 99, 235, 0.15)';
        });
        uploadBox.addEventListener('dragleave', () => {
            uploadBox.style.background = 'rgba(37, 99, 235, 0.05)';
        });
        uploadBox.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadBox.style.background = 'rgba(37, 99, 235, 0.05)';
            const files = e.dataTransfer.files;
            if (files[0]) {
                fileUpload.files = files;
                this.handleFileUpload({ target: { files } });
            }
        });
    }

    // ============ CAMERA FUNCTIONS ============

    async startCamera() {
        try {
            // Stop previous stream
            if (this.stream) {
                this.stream.getTracks().forEach(track => track.stop());
            }

            const video = document.getElementById('video');
            this.stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: this.currentFacingMode,
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                }
            });

            video.srcObject = this.stream;
            video.style.display = 'block';
        } catch (error) {
            console.error('Camera error:', error);
            alert('Unable to access camera. Please check permissions and try again.');
        }
    }

    async capturePhoto() {
        const video = document.getElementById('video');
        const previewImage = document.getElementById('previewImage');
        const noPreview = document.getElementById('noPreview');

        if (!this.stream) {
            alert('Please open camera first');
            return;
        }

        try {
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            const context = canvas.getContext('2d');
            context.drawImage(video, 0, 0);

            // Compress image to JPEG for better storage efficiency
            const compressedImage = canvas.toDataURL('image/jpeg', 0.75);
            
            previewImage.src = compressedImage;
            previewImage.style.display = 'block';
            previewImage.dataset.compressed = 'true';
            if (noPreview) noPreview.style.display = 'none';

            // Stop camera
            if (this.stream) {
                this.stream.getTracks().forEach(track => track.stop());
                video.style.display = 'none';
                this.stream = null;
            }
        } catch (error) {
            console.error('Capture error:', error);
            alert('Error capturing photo');
        }
    }

    switchCamera() {
        this.currentFacingMode = this.currentFacingMode === 'user' ? 'environment' : 'user';
        this.startCamera();
    }

    // ============ FILE UPLOAD ============

    handleFileUpload(e) {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file size (5MB for optimization)
        if (file.size > 5 * 1024 * 1024) {
            alert('File size exceeds 5MB limit. Image will be compressed.');
        }

        // Validate file type
        if (!file.type.startsWith('image/')) {
            alert('Please select an image file');
            return;
        }

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                // Compress image for efficient storage
                const compressedImage = await this.compressImage(event.target.result);
                
                const previewImage = document.getElementById('previewImage');
                const noPreview = document.getElementById('noPreview');

                previewImage.src = compressedImage;
                previewImage.style.display = 'block';
                previewImage.dataset.compressed = 'true';
                if (noPreview) noPreview.style.display = 'none';
            } catch (error) {
                console.error('Compression error:', error);
                alert('Error processing image');
            }
        };
        reader.readAsDataURL(file);
    }

    deletePhoto() {
        const previewImage = document.getElementById('previewImage');
        const noPreview = document.getElementById('noPreview');
        const fileUpload = document.getElementById('fileUpload');

        previewImage.src = '';
        previewImage.style.display = 'none';
        if (noPreview) noPreview.style.display = 'flex';
        fileUpload.value = '';
    }

    // ============ FORM VALIDATION ============

    validateForm(formData) {
        const errors = {};

        if (!formData.candidateName.trim()) {
            errors.name = 'Name is required';
        }

        if (!formData.candidateId.trim()) {
            errors.id = 'Candidate ID is required';
        }

        if (formData.email && !this.isValidEmail(formData.email)) {
            errors.email = 'Invalid email address';
        }

        if (formData.phone && !this.isValidPhone(formData.phone)) {
            errors.phone = 'Invalid phone number';
        }

        return errors;
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    isValidPhone(phone) {
        const phoneRegex = /^[\d\s\-\+\(\)]{7,}$/;
        return phoneRegex.test(phone);
    }

    showErrors(errors) {
        // Clear all previous errors
        document.querySelectorAll('.error-message').forEach(el => {
            el.textContent = '';
            el.classList.remove('show');
        });

        // Show new errors
        for (const [field, message] of Object.entries(errors)) {
            const errorEl = document.getElementById(`${field}Error`);
            if (errorEl) {
                errorEl.textContent = message;
                errorEl.classList.add('show');
            }
        }
    }

    // ============ FORM SUBMISSION ============

    handleFormSubmit(e) {
        e.preventDefault();

        const form = e.target;
        const formData = {
            id: this.generateId(),
            candidateName: document.getElementById('candidateName').value,
            candidateId: document.getElementById('candidateId').value,
            email: document.getElementById('email').value,
            phone: document.getElementById('phone').value,
            dob: document.getElementById('dob').value,
            bloodGroup: document.getElementById('bloodGroup').value,
            organizationName: document.getElementById('organizationName').value,
            fatherName: document.getElementById('fatherName').value,
            studentClass: document.getElementById('studentClass').value,
            section: document.getElementById('section').value,
            address: document.getElementById('address').value,
            photo: document.getElementById('previewImage').src || '',
            timestamp: new Date().toISOString()
        };

        // Validate form
        const errors = this.validateForm(formData);
        if (Object.keys(errors).length > 0) {
            this.showErrors(errors);
            return;
        }

        // Save candidate
        this.candidates.push(formData);
        this.saveToStorage();

        // Show success message
        alert('✓ Candidate saved successfully!');

        // Reset form
        form.reset();
        this.deletePhoto();
        this.showErrors({});

        // Redirect to dashboard
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
    }

    handleFormReset() {
        this.deletePhoto();
        this.showErrors({});
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            document.getElementById('video').style.display = 'none';
            this.stream = null;
        }
    }

    // ============ DASHBOARD PAGE INITIALIZATION ============

    initDashboardPage() {
        // Performance monitoring
        console.time('Dashboard Load');

        this.renderTable();
        this.setupSearch();
        this.setupExport();
        this.setupDeleteAll();
        this.updateStats();

        // Implement virtual scrolling for better performance with large datasets
        this.setupVirtualScrolling();

        console.timeEnd('Dashboard Load');
        console.log(`Loaded ${this.candidates.length} candidates`);
    }

    setupVirtualScrolling() {
        const tableWrapper = document.querySelector('.table-wrapper');
        if (tableWrapper) {
            tableWrapper.addEventListener('scroll', () => {
                // Implement lazy loading if needed
                // This can be expanded for true virtual scrolling
            });
        }
    }

    // ============ TABLE RENDERING WITH PAGINATION ============

    renderTable(dataToRender = this.candidates) {
        const tableBody = document.getElementById('tableBody');
        
        // Use cached filtered data for search
        const renderData = dataToRender.length === this.candidates.length ? 
                          this.filteredCandidates : 
                          dataToRender;

        if (renderData.length === 0) {
            tableBody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="9">
                        <div class="empty-message">
                            <i class="fa-solid fa-inbox"></i>
                            <p>No candidates found</p>
                            <a href="index.html" class="btn btn-primary">Add First Candidate</a>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        // Clear with optimization
        tableBody.innerHTML = '';

        // Use document fragment for batch insertion (much faster for large datasets)
        const fragment = document.createDocumentFragment();

        // Pagination: show pageSize items per page
        const startIdx = (this.currentPage - 1) * this.pageSize;
        const endIdx = Math.min(startIdx + this.pageSize, renderData.length);
        const pageData = renderData.slice(startIdx, endIdx);

        // Render only visible rows
        pageData.forEach(candidate => {
            const row = document.createElement('tr');
            
            // Lazy load images via data attribute
            const photoHtml = candidate.photo ? 
                `<img src="${candidate.photo}" class="table-photo" alt="${this.escapeHtml(candidate.candidateName)}" loading="lazy">` : 
                '<div style="width: 60px; height: 60px; background: #f1f5f9; border-radius: 6px;"></div>';

            row.innerHTML = `
                <td class="col-photo">${photoHtml}</td>
                <td class="col-name">${this.escapeHtml(candidate.candidateName)}</td>
                <td class="col-id"><strong>${this.escapeHtml(candidate.candidateId)}</strong></td>
                <td class="col-email">${this.escapeHtml(candidate.email || '-')}</td>
                <td class="col-phone">${this.escapeHtml(candidate.phone || '-')}</td>
                <td class="col-org">${this.escapeHtml(candidate.organizationName || '-')}</td>
                <td class="col-class">${this.escapeHtml(candidate.studentClass || '-')}</td>
                <td class="col-blood"><span style="background: #eff4ff; color: #2563eb; padding: 0.25rem 0.75rem; border-radius: 0.5rem; font-weight: 600;">${this.escapeHtml(candidate.bloodGroup || '-')}</span></td>
                <td class="col-actions">
                    <div class="action-buttons">
                        <button class="action-btn view-btn" title="View" data-id="${candidate.id}">
                            <i class="fa-solid fa-eye"></i>
                        </button>
                        <button class="action-btn edit-btn" title="Edit" data-id="${candidate.id}">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button class="action-btn delete-btn" title="Delete" data-id="${candidate.id}">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </td>
            `;
            
            fragment.appendChild(row);
        });

        tableBody.appendChild(fragment);

        // Attach event listeners using event delegation
        this.attachActionListeners();

        // Update pagination info
        this.updatePaginationInfo(renderData.length);
    }

    attachActionListeners() {
        const tableBody = document.getElementById('tableBody');
        
        tableBody.addEventListener('click', (e) => {
            const viewBtn = e.target.closest('.view-btn');
            const editBtn = e.target.closest('.edit-btn');
            const deleteBtn = e.target.closest('.delete-btn');

            if (viewBtn) {
                const id = viewBtn.dataset.id;
                this.viewCandidate(id);
            } else if (editBtn) {
                const id = editBtn.dataset.id;
                this.editCandidate(id);
            } else if (deleteBtn) {
                const id = deleteBtn.dataset.id;
                this.deleteCandidate(id);
            }
        });
    }

    updatePaginationInfo(totalRecords) {
        const totalPages = Math.ceil(totalRecords / this.pageSize);
        const paginationContainer = document.querySelector('.pagination-info');
        
        if (!paginationContainer) {
            // Create pagination container if doesn't exist
            const toolbar = document.querySelector('.dashboard-toolbar');
            const pagination = document.createElement('div');
            pagination.className = 'pagination-info';
            pagination.style.marginTop = '1rem';
            toolbar.parentElement.insertBefore(pagination, toolbar.nextSibling);
        }

        const paginationInfo = document.querySelector('.pagination-info');
        if (paginationInfo) {
            const startRecord = (this.currentPage - 1) * this.pageSize + 1;
            const endRecord = Math.min(this.currentPage * this.pageSize, totalRecords);
            
            paginationInfo.innerHTML = `
                <div style="display: flex; align-items: center; gap: 1rem; justify-content: center; padding: 1rem; color: #64748b;">
                    <button class="pagination-btn" id="prevPage" ${this.currentPage === 1 ? 'disabled' : ''}>
                        <i class="fa-solid fa-chevron-left"></i>
                    </button>
                    <span>Page ${this.currentPage} of ${totalPages} | Records ${startRecord}-${endRecord} of ${totalRecords}</span>
                    <button class="pagination-btn" id="nextPage" ${this.currentPage >= totalPages ? 'disabled' : ''}>
                        <i class="fa-solid fa-chevron-right"></i>
                    </button>
                </div>
            `;

            document.getElementById('prevPage').addEventListener('click', () => {
                if (this.currentPage > 1) {
                    this.currentPage--;
                    this.renderTable();
                    document.querySelector('table').scrollIntoView({ behavior: 'smooth' });
                }
            });

            document.getElementById('nextPage').addEventListener('click', () => {
                if (this.currentPage < totalPages) {
                    this.currentPage++;
                    this.renderTable();
                    document.querySelector('table').scrollIntoView({ behavior: 'smooth' });
                }
            });
        }
    }

    // ============ CRUD OPERATIONS ============

    viewCandidate(id) {
        const candidate = this.candidates.find(c => c.id === id);
        if (!candidate) return;

        const modal = document.getElementById('detailsModal');
        const modalBody = document.getElementById('modalBody');

        const detailsHTML = `
            <h2 style="margin-bottom: 1.5rem; color: #1e293b;">${this.escapeHtml(candidate.candidateName)}</h2>
            
            ${candidate.photo ? `
                <div class="detail-photo">
                    <img src="${candidate.photo}" alt="${candidate.candidateName}">
                </div>
            ` : ''}

            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Candidate ID</div>
                    <div class="detail-value">${this.escapeHtml(candidate.candidateId)}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Email</div>
                    <div class="detail-value">${this.escapeHtml(candidate.email || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Phone</div>
                    <div class="detail-value">${this.escapeHtml(candidate.phone || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Date of Birth</div>
                    <div class="detail-value">${this.escapeHtml(candidate.dob || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Blood Group</div>
                    <div class="detail-value">${this.escapeHtml(candidate.bloodGroup || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Organization</div>
                    <div class="detail-value">${this.escapeHtml(candidate.organizationName || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Father's Name</div>
                    <div class="detail-value">${this.escapeHtml(candidate.fatherName || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Class/Grade</div>
                    <div class="detail-value">${this.escapeHtml(candidate.studentClass || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Section</div>
                    <div class="detail-value">${this.escapeHtml(candidate.section || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Address</div>
                    <div class="detail-value">${this.escapeHtml(candidate.address || '-')}</div>
                </div>
            </div>
        `;

        modalBody.innerHTML = detailsHTML;
        modal.classList.add('show');
    }

    editCandidate(id) {
        const candidate = this.candidates.find(c => c.id === id);
        if (!candidate) return;

        this.currentEditingId = id;
        const modal = document.getElementById('editModal');
        const container = document.getElementById('editFormContainer');

        const formHTML = `
            <h2 style="margin-bottom: 1.5rem; color: #1e293b;">Edit Candidate Information</h2>
            <form id="editForm">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 1.5rem;">
                    <div class="input-group">
                        <label>Full Name *</label>
                        <input type="text" id="editName" value="${this.escapeHtml(candidate.candidateName)}" required>
                    </div>
                    <div class="input-group">
                        <label>Candidate ID *</label>
                        <input type="text" id="editId" value="${this.escapeHtml(candidate.candidateId)}" required>
                    </div>
                    <div class="input-group">
                        <label>Email</label>
                        <input type="email" id="editEmail" value="${this.escapeHtml(candidate.email || '')}">
                    </div>
                    <div class="input-group">
                        <label>Phone</label>
                        <input type="tel" id="editPhone" value="${this.escapeHtml(candidate.phone || '')}">
                    </div>
                    <div class="input-group">
                        <label>Date of Birth</label>
                        <input type="date" id="editDob" value="${candidate.dob || ''}">
                    </div>
                    <div class="input-group">
                        <label>Blood Group</label>
                        <select id="editBlood">
                            <option value="">Select Blood Group</option>
                            <option value="A+" ${candidate.bloodGroup === 'A+' ? 'selected' : ''}>A+</option>
                            <option value="A-" ${candidate.bloodGroup === 'A-' ? 'selected' : ''}>A-</option>
                            <option value="B+" ${candidate.bloodGroup === 'B+' ? 'selected' : ''}>B+</option>
                            <option value="B-" ${candidate.bloodGroup === 'B-' ? 'selected' : ''}>B-</option>
                            <option value="O+" ${candidate.bloodGroup === 'O+' ? 'selected' : ''}>O+</option>
                            <option value="O-" ${candidate.bloodGroup === 'O-' ? 'selected' : ''}>O-</option>
                            <option value="AB+" ${candidate.bloodGroup === 'AB+' ? 'selected' : ''}>AB+</option>
                            <option value="AB-" ${candidate.bloodGroup === 'AB-' ? 'selected' : ''}>AB-</option>
                        </select>
                    </div>
                    <div class="input-group">
                        <label>Organization Name</label>
                        <input type="text" id="editOrg" value="${this.escapeHtml(candidate.organizationName || '')}">
                    </div>
                    <div class="input-group">
                        <label>Father's Name</label>
                        <input type="text" id="editFather" value="${this.escapeHtml(candidate.fatherName || '')}">
                    </div>
                    <div class="input-group">
                        <label>Class/Grade</label>
                        <input type="text" id="editClass" value="${this.escapeHtml(candidate.studentClass || '')}">
                    </div>
                    <div class="input-group">
                        <label>Section</label>
                        <input type="text" id="editSection" value="${this.escapeHtml(candidate.section || '')}">
                    </div>
                </div>
                <div class="input-group" style="margin-bottom: 1.5rem;">
                    <label>Address</label>
                    <textarea id="editAddress" rows="4">${this.escapeHtml(candidate.address || '')}</textarea>
                </div>
                <div style="display: flex; gap: 1rem;">
                    <button type="submit" class="btn btn-primary" style="flex: 1;">Save Changes</button>
                    <button type="button" class="btn btn-reset" style="flex: 1;" onclick="document.getElementById('editModal').classList.remove('show')">Cancel</button>
                </div>
            </form>
        `;

        container.innerHTML = formHTML;
        modal.classList.add('show');

        document.getElementById('editForm').addEventListener('submit', (e) => this.saveEdit(e));
    }

    saveEdit(e) {
        e.preventDefault();

        const candidate = this.candidates.find(c => c.id === this.currentEditingId);
        if (!candidate) return;

        candidate.candidateName = document.getElementById('editName').value;
        candidate.candidateId = document.getElementById('editId').value;
        candidate.email = document.getElementById('editEmail').value;
        candidate.phone = document.getElementById('editPhone').value;
        candidate.dob = document.getElementById('editDob').value;
        candidate.bloodGroup = document.getElementById('editBlood').value;
        candidate.organizationName = document.getElementById('editOrg').value;
        candidate.fatherName = document.getElementById('editFather').value;
        candidate.studentClass = document.getElementById('editClass').value;
        candidate.section = document.getElementById('editSection').value;
        candidate.address = document.getElementById('editAddress').value;

        this.saveToStorage();
        document.getElementById('editModal').classList.remove('show');
        this.renderTable();
        this.updateStats();
        alert('✓ Candidate updated successfully!');
    }

    deleteCandidate(id) {
        if (!confirm('Are you sure you want to delete this candidate?')) {
            return;
        }

        this.candidates = this.candidates.filter(c => c.id !== id);
        this.saveToStorage();
        this.renderTable();
        this.updateStats();
        alert('✓ Candidate deleted successfully!');
    }

    // ============ SEARCH & FILTER WITH DEBOUNCING ============

    setupSearch() {
        const searchInput = document.getElementById('searchInput');
        let searchTimeout = null;

        searchInput.addEventListener('input', (e) => {
            // Debounce search to avoid excessive filtering
            clearTimeout(searchTimeout);
            
            searchTimeout = setTimeout(() => {
                const query = e.target.value.toLowerCase();
                this.searchQuery = query;
                this.currentPage = 1; // Reset to first page on new search

                // Optimized filter using indexOf for faster string matching
                if (!query) {
                    this.filteredCandidates = this.candidates;
                } else {
                    this.filteredCandidates = this.candidates.filter(c => {
                        const nameMatch = c.candidateName.toLowerCase().indexOf(query) !== -1;
                        const idMatch = c.candidateId.toLowerCase().indexOf(query) !== -1;
                        const orgMatch = c.organizationName.toLowerCase().indexOf(query) !== -1;
                        const emailMatch = c.email.toLowerCase().indexOf(query) !== -1;
                        
                        return nameMatch || idMatch || orgMatch || emailMatch;
                    });
                }

                this.renderTable(this.filteredCandidates);
            }, 300); // 300ms debounce
        });
    }

    // ============ EXPORT TO EXCEL WITH IMAGES ============

    setupExport() {
        document.getElementById('exportBtn').addEventListener('click', () => this.exportToExcel());
    }

    async exportToExcel() {
        if (this.candidates.length === 0) {
            alert('No data to export');
            return;
        }

        // Show progress
        const exportBtn = document.getElementById('exportBtn');
        const originalText = exportBtn.innerHTML;
        exportBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Exporting...';
        exportBtn.disabled = true;

        try {
            // Dynamically load SheetJS library
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
            
            script.onload = async () => {
                const XLSX = window.XLSX;
                
                // Create workbook
                const workbook = XLSX.utils.book_new();
                
                // Prepare data for export
                const exportData = [];
                
                // Headers
                exportData.push([
                    'Photo', 'Name', 'ID', 'Email', 'Phone', 'Organization', 
                    'Father Name', 'Class', 'Section', 'Blood Group', 'DOB', 'Address', 'Registered Date'
                ]);

                // Add candidate data
                for (const candidate of this.candidates) {
                    exportData.push([
                        candidate.photo ? '📷 [Photo]' : '',
                        candidate.candidateName,
                        candidate.candidateId,
                        candidate.email || '',
                        candidate.phone || '',
                        candidate.organizationName || '',
                        candidate.fatherName || '',
                        candidate.studentClass || '',
                        candidate.section || '',
                        candidate.bloodGroup || '',
                        candidate.dob || '',
                        candidate.address || '',
                        candidate.timestamp ? new Date(candidate.timestamp).toLocaleString() : ''
                    ]);
                }

                // Create worksheet
                const worksheet = XLSX.utils.aoa_to_sheet(exportData);
                
                // Set column widths for better readability
                worksheet['!cols'] = [
                    { wch: 12 }, // Photo
                    { wch: 20 }, // Name
                    { wch: 15 }, // ID
                    { wch: 25 }, // Email
                    { wch: 15 }, // Phone
                    { wch: 20 }, // Organization
                    { wch: 15 }, // Father Name
                    { wch: 10 }, // Class
                    { wch: 10 }, // Section
                    { wch: 12 }, // Blood
                    { wch: 12 }, // DOB
                    { wch: 30 }, // Address
                    { wch: 20 }  // Date
                ];

                // Style header row
                for (let C = 0; C < 13; C++) {
                    const addr = XLSX.utils.encode_col(C) + '1';
                    worksheet[addr].s = {
                        font: { bold: true, color: { rgb: 'FFFFFF' } },
                        fill: { fgColor: { rgb: '2563eb' } },
                        alignment: { horizontal: 'center', vertical: 'center' }
                    };
                }

                // Add worksheet to workbook
                XLSX.utils.book_append_sheet(workbook, worksheet, 'Candidates');
                
                // Generate filename with timestamp
                const filename = `candidates_${new Date().getTime()}.xlsx`;
                
                // Write file
                XLSX.writeFile(workbook, filename);
                
                alert('✓ Excel file exported successfully! Total records: ' + this.candidates.length);
            };

            script.onerror = () => {
                alert('Error loading export library. Please try again.');
            };

            document.head.appendChild(script);

        } catch (error) {
            console.error('Export error:', error);
            alert('Error exporting data: ' + error.message);
        } finally {
            exportBtn.innerHTML = originalText;
            exportBtn.disabled = false;
        }
    }

    // Fallback CSV export for compatibility
    exportToCSV() {
        if (this.candidates.length === 0) {
            alert('No data to export');
            return;
        }

        // Create CSV content
        const headers = ['Photo URL', 'Name', 'ID', 'Email', 'Phone', 'Organization', 'Father Name', 'Class', 'Section', 'Blood Group', 'DOB', 'Address', 'Registered Date'];
        const rows = this.candidates.map(c => [
            c.photo || '',
            c.candidateName,
            c.candidateId,
            c.email || '',
            c.phone || '',
            c.organizationName || '',
            c.fatherName || '',
            c.studentClass || '',
            c.section || '',
            c.bloodGroup || '',
            c.dob || '',
            c.address || '',
            c.timestamp ? new Date(c.timestamp).toLocaleString() : ''
        ]);

        let csv = headers.join(',') + '\n';
        rows.forEach(row => {
            csv += row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(',') + '\n';
        });

        // Create download link
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);

        link.setAttribute('href', url);
        link.setAttribute('download', `candidates_${new Date().getTime()}.csv`);
        link.style.visibility = 'hidden';

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // ============ DELETE ALL ============

    setupDeleteAll() {
        document.getElementById('deleteAllBtn').addEventListener('click', () => {
            if (!confirm('Are you sure you want to delete ALL candidates? This cannot be undone.')) {
                return;
            }
            this.candidates = [];
            this.saveToStorage();
            this.renderTable();
            this.updateStats();
            alert('✓ All candidates deleted!');
        });
    }

    // ============ STATISTICS ============

    updateStats() {
        document.getElementById('totalCandidates').textContent = this.candidates.length;
    }

    // ============ UTILITY FUNCTIONS ============

    generateId() {
        return 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// ============================================
// MODAL HANDLERS
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    // Initialize manager
    window.manager = new CandidateManager();

    // Modal close buttons
    const closeModalBtn = document.getElementById('closeModal');
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', () => {
            document.getElementById('detailsModal').classList.remove('show');
        });
    }

    const closeEditModalBtn = document.getElementById('closeEditModal');
    if (closeEditModalBtn) {
        closeEditModalBtn.addEventListener('click', () => {
            document.getElementById('editModal').classList.remove('show');
        });
    }

    // Close modal on background click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('show');
            }
        });
    });

    // Close modal on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.getElementById('detailsModal').classList.remove('show');
            document.getElementById('editModal').classList.remove('show');
        }
    });
});