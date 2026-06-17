// State Management
let releases = [];
let filteredReleases = [];
let activeFilter = 'all';
let searchQuery = '';
let currentTweetText = '';
let activeUpdate = null;
let currentPage = 1;
const itemsPerPage = 15;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const syncStatus = document.getElementById('sync-status');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const categoryFilters = document.getElementById('category-filters');
const timeline = document.getElementById('notes-timeline');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const exportCsvBtn = document.getElementById('export-csv-btn');
const loadMoreContainer = document.getElementById('load-more-container');
const loadMoreBtn = document.getElementById('load-more-btn');

// Feed states
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');
const emptyState = document.getElementById('empty-state');

// Stats DOM Elements
const statTotal = document.getElementById('stat-total').querySelector('.stat-value');
const statFeatures = document.getElementById('stat-features').querySelector('.stat-value');
const statAnnouncements = document.getElementById('stat-announcements').querySelector('.stat-value');
const statOther = document.getElementById('stat-other').querySelector('.stat-value');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCount = document.getElementById('char-count');
const previewDate = document.getElementById('preview-date');
const previewType = document.getElementById('preview-type');
const previewTextContent = document.getElementById('preview-text-content');
const closeModalBtn = document.getElementById('close-modal');
const cancelTweetBtn = document.getElementById('cancel-tweet');
const submitTweetBtn = document.getElementById('submit-tweet');

// Toast Notification
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleases();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));
    
    // Theme toggle & export CSV
    themeToggleBtn.addEventListener('click', toggleTheme);
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    // Load More pagination
    loadMoreBtn.addEventListener('click', () => {
        currentPage++;
        applyFiltersAndSearch();
    });
    
    // Search input handlers
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery ? 'flex' : 'none';
        currentPage = 1;
        applyFiltersAndSearch();
    });
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        currentPage = 1;
        applyFiltersAndSearch();
        searchInput.focus();
    });
    
    // Tweet Modal event handlers
    closeModalBtn.addEventListener('click', hideTweetModal);
    cancelTweetBtn.addEventListener('click', hideTweetModal);
    
    tweetTextarea.addEventListener('input', (e) => {
        updateTweetLength(e.target.value);
    });
    
    submitTweetBtn.addEventListener('click', () => {
        if (tweetTextarea.value.length > 280) return;
        const text = encodeURIComponent(tweetTextarea.value);
        const twitterUrl = `https://twitter.com/intent/tweet?text=${text}`;
        window.open(twitterUrl, '_blank', 'width=550,height=420');
        hideTweetModal();
    });
    
    // Click outside modal to close
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            hideTweetModal();
        }
    });
}

// Fetch Release Notes
async function fetchReleases(forceRefresh = false) {
    currentPage = 1;
    showState('loading');
    refreshBtn.disabled = true;
    refreshIcon.style.animation = 'spin 1s linear infinite';
    syncStatus.textContent = 'Syncing notes...';

    const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Server returned status ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'error') {
            throw new Error(result.message);
        }
        
        releases = result.data;
        
        // Format last fetched time
        if (result.last_fetched) {
            const date = new Date(result.last_fetched * 1000);
            syncStatus.textContent = `Last synced: ${formatTime(date)}`;
        } else {
            syncStatus.textContent = 'Synced';
        }
        
        if (result.status === 'warning') {
            showToast(result.message);
        }

        // Build dashboard stats and filters
        updateStats();
        buildFilterBadges();
        
        // Render timeline
        applyFiltersAndSearch();
        
    } catch (error) {
        console.error('Error fetching release notes:', error);
        errorMessage.textContent = error.message || 'An error occurred while fetching release notes.';
        showState('error');
        syncStatus.textContent = 'Sync failed';
    } finally {
        refreshBtn.disabled = false;
        refreshIcon.style.animation = 'none';
    }
}

// Format Date/Time helper
function formatTime(date) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// Show/Hide States helper
function showState(state) {
    loadingState.style.display = state === 'loading' ? 'flex' : 'none';
    errorState.style.display = state === 'error' ? 'flex' : 'none';
    emptyState.style.display = state === 'empty' ? 'flex' : 'none';
    timeline.style.display = state === 'content' ? 'flex' : 'none';
}

// Calculate Stats for Dashboard
function updateStats() {
    const total = releases.length;
    let features = 0;
    let announcements = 0;
    let other = 0;
    
    releases.forEach(item => {
        const type = item.type.toLowerCase();
        if (type.includes('feature')) {
            features++;
        } else if (type.includes('announcement')) {
            announcements++;
        } else {
            other++;
        }
    });
    
    statTotal.textContent = total;
    statFeatures.textContent = features;
    statAnnouncements.textContent = announcements;
    statOther.textContent = other;
}

// Dynamically Build Filter Badges
function buildFilterBadges() {
    // Count items per category
    const counts = { all: releases.length };
    
    releases.forEach(item => {
        const type = item.type;
        counts[type] = (counts[type] || 0) + 1;
    });
    
    // Sort types (most frequent first, except 'all')
    const sortedTypes = Object.keys(counts).filter(t => t !== 'all').sort((a, b) => counts[b] - counts[a]);
    
    // Clear and build HTML
    categoryFilters.innerHTML = '';
    
    // All badge
    const allBadge = document.createElement('button');
    allBadge.className = `badge ${activeFilter === 'all' ? 'active' : ''}`;
    allBadge.setAttribute('data-filter', 'all');
    allBadge.innerHTML = `All <span>(${counts.all})</span>`;
    allBadge.addEventListener('click', () => selectFilter('all'));
    categoryFilters.appendChild(allBadge);
    
    // Type badges
    sortedTypes.forEach(type => {
        const badge = document.createElement('button');
        badge.className = `badge ${activeFilter === type ? 'active' : ''}`;
        badge.setAttribute('data-filter', type);
        badge.innerHTML = `${type} <span>(${counts[type]})</span>`;
        badge.addEventListener('click', () => selectFilter(type));
        categoryFilters.appendChild(badge);
    });
}

// Select Filter
function selectFilter(filterName) {
    activeFilter = filterName;
    currentPage = 1;
    
    // Update active class
    const badges = categoryFilters.querySelectorAll('.badge');
    badges.forEach(badge => {
        if (badge.getAttribute('data-filter') === filterName) {
            badge.classList.add('active');
        } else {
            badge.classList.remove('active');
        }
    });
    
    applyFiltersAndSearch();
}

// Apply local filter & search
function applyFiltersAndSearch() {
    filteredReleases = releases.filter(item => {
        // Filter match
        const matchesFilter = activeFilter === 'all' || item.type === activeFilter;
        
        // Search match
        const matchesSearch = !searchQuery || 
            item.type.toLowerCase().includes(searchQuery) ||
            item.date.toLowerCase().includes(searchQuery) ||
            item.text.toLowerCase().includes(searchQuery);
            
        return matchesFilter && matchesSearch;
    });
    
    // Paginate sliced list
    const paginatedReleases = filteredReleases.slice(0, currentPage * itemsPerPage);
    
    if (filteredReleases.length === 0) {
        showState('empty');
        loadMoreContainer.style.display = 'none';
    } else {
        renderTimeline(paginatedReleases);
        showState('content');
        
        // Show/hide Load More button
        if (paginatedReleases.length < filteredReleases.length) {
            loadMoreContainer.style.display = 'flex';
        } else {
            loadMoreContainer.style.display = 'none';
        }
    }
}

// Helper to determine CSS class for badges
function getTypeClass(type) {
    const t = type.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('announcement')) return 'announcement';
    if (t.includes('changed')) return 'changed';
    if (t.includes('deprecated')) return 'deprecated';
    if (t.includes('fixed') || t.includes('bug')) return 'fixed';
    if (t.includes('security')) return 'security';
    return 'update';
}

// Render the Timeline Feed
function renderTimeline(itemsToRender) {
    timeline.innerHTML = '';
    
    itemsToRender.forEach(item => {
        const typeClass = getTypeClass(item.type);
        const relativeTime = getRelativeTime(item.updated_raw);
        
        const card = document.createElement('article');
        card.className = `note-card glass`;
        card.style.borderLeftColor = `var(--color-${typeClass})`;
        
        // HTML construction
        card.innerHTML = `
            <div class="card-header">
                <div class="card-metadata">
                    <span class="card-date">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                            <line x1="16" y1="2" x2="16" y2="6"></line>
                            <line x1="8" y1="2" x2="8" y2="6"></line>
                            <line x1="3" y1="10" x2="21" y2="10"></line>
                        </svg>
                        ${item.date} ${relativeTime ? `<span class="relative-date">• ${relativeTime}</span>` : ''}
                    </span>
                    <span class="type-badge ${typeClass}">${item.type}</span>
                </div>
                
                <div class="card-actions">
                    <button class="action-btn tweet-btn" title="Tweet about this update">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                    </button>
                    <button class="action-btn copy-text-btn" title="Copy update text to clipboard">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                            <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                        </svg>
                    </button>
                    <button class="action-btn copy-btn" title="Copy link to this update">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                        </svg>
                    </button>
                </div>
            </div>
            
            <div class="card-body">
                ${item.html}
            </div>
        `;
        
        // Add Event Listeners to actions
        card.querySelector('.tweet-btn').addEventListener('click', () => showTweetModal(item));
        card.querySelector('.copy-text-btn').addEventListener('click', (e) => copyTextToClipboard(item.text, e.currentTarget));
        card.querySelector('.copy-btn').addEventListener('click', (e) => copyToClipboard(item.link, e.currentTarget));
        
        timeline.appendChild(card);
    });
}

/// Copy to Clipboard (Link)
function copyToClipboard(text, btn) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Link copied to clipboard!');
        triggerCopyFeedback(btn);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
        showToast('Failed to copy link.');
    });
}

// Toast Display
function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.add('active');
    
    setTimeout(() => {
        toast.classList.remove('active');
    }, 2500);
}

// Open Tweet Composer Modal
function showTweetModal(item) {
    activeUpdate = item;
    
    // Dynamic tag styling
    const typeClass = getTypeClass(item.type);
    previewType.className = `preview-type ${typeClass}`;
    previewType.textContent = item.type;
    previewDate.textContent = item.date;
    previewTextContent.textContent = item.text;
    
    // Auto-generate tweet text with characters checking
    // Tweet format: BigQuery [Type]: [Text] ...
    // Read more: [Link]
    // #BigQuery #GoogleCloud
    const hashtags = ' #BigQuery #GoogleCloud';
    const linkSuffix = `\n\nRead more: ${item.link}`;
    const headerPrefix = `BigQuery ${item.type}: `;
    
    // Calculate space left for actual description text
    const metaLength = headerPrefix.length + linkSuffix.length + hashtags.length;
    const maxDescLength = 280 - metaLength;
    
    let description = item.text;
    if (description.length > maxDescLength) {
        description = description.substring(0, maxDescLength - 4) + '...';
    }
    
    const defaultTweet = `${headerPrefix}${description}${linkSuffix}${hashtags}`;
    
    tweetTextarea.value = defaultTweet;
    updateTweetLength(defaultTweet);
    
    tweetModal.classList.add('active');
    setTimeout(() => tweetTextarea.focus(), 150);
}

// Close Tweet Composer Modal
function hideTweetModal() {
    tweetModal.classList.remove('active');
    activeUpdate = null;
}

// Update Tweet text length display & validation
function updateTweetLength(text) {
    const length = text.length;
    charCount.textContent = `${length} / 280`;
    
    // Class coloring based on threshold
    if (length > 280) {
        charCount.className = 'char-count error';
        submitTweetBtn.disabled = true;
    } else if (length > 250) {
        charCount.className = 'char-count warning';
        submitTweetBtn.disabled = false;
    } else {
        charCount.className = 'char-count';
        submitTweetBtn.disabled = false;
    }
}

// Copy Text content to clipboard
function copyTextToClipboard(text, btn) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Update text copied to clipboard!');
        triggerCopyFeedback(btn);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
        showToast('Failed to copy text.');
    });
}

// Button copy success icon feedback
function triggerCopyFeedback(btn) {
    if (!btn) return;
    const originalHTML = btn.innerHTML;
    btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="var(--color-feature)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 15px; height: 15px;">
            <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
    `;
    btn.classList.add('copy-success');
    
    setTimeout(() => {
        btn.innerHTML = originalHTML;
        btn.classList.remove('copy-success');
    }, 1500);
}

// Calculate relative time string
function getRelativeTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    const now = new Date();
    
    // Strip hours/minutes to get calendar-day relative calculations
    const dDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const diffTime = dNow - dDate;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) {
        const weeks = Math.floor(diffDays / 7);
        return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
    }
    const months = Math.floor(diffDays / 30);
    return months === 1 ? '1 month ago' : `${months} months ago`;
}

// Theme management functions
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        updateThemeIcons(true);
    } else {
        document.body.classList.remove('light-theme');
        updateThemeIcons(false);
    }
}

// Toggle light/dark classes
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    updateThemeIcons(isLight);
}

// UI icon updater
function updateThemeIcons(isLight) {
    const sunIcon = themeToggleBtn.querySelector('.sun-icon');
    const moonIcon = themeToggleBtn.querySelector('.moon-icon');
    if (isLight) {
        sunIcon.style.display = 'none';
        moonIcon.style.display = 'block';
    } else {
        sunIcon.style.display = 'block';
        moonIcon.style.display = 'none';
    }
}

// Export filtered releases to CSV with spinner feedback
function exportToCSV() {
    if (filteredReleases.length === 0) {
        showToast('No releases to export.');
        return;
    }
    
    const originalHTML = exportCsvBtn.innerHTML;
    exportCsvBtn.disabled = true;
    exportCsvBtn.innerHTML = `
        <div class="spinner-sm"></div>
        <span>Exporting...</span>
    `;
    
    // Mini delay to visually show exporting state
    setTimeout(() => {
        let csvContent = 'Date,Category,Link,Description\n';
        
        filteredReleases.forEach(item => {
            const date = escapeCSV(item.date);
            const category = escapeCSV(item.type);
            const link = escapeCSV(item.link);
            const text = escapeCSV(item.text);
            
            csvContent += `"${date}","${category}","${link}","${text}"\n`;
        });
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `bigquery_releases_${activeFilter}_${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Restore state
        exportCsvBtn.disabled = false;
        exportCsvBtn.innerHTML = originalHTML;
        showToast('Exported to CSV successfully!');
    }, 600);
}

function escapeCSV(str) {
    if (!str) return '';
    return str.replace(/"/g, '""');
}
