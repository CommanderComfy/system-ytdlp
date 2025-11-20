// Component loader for modular HTML
async function loadComponent(elementId, htmlFile) {
    try {
        const response = await fetch(htmlFile);
        const html = await response.text();
        document.getElementById(elementId).innerHTML = html;
    } catch (error) {
        console.error('Failed to load component:', error);
    }
}

// Load modal component when page loads
document.addEventListener('DOMContentLoaded', async function() {
    // Create container for modal
    const modalContainer = document.createElement('div');
    modalContainer.id = 'modal-container';
    document.body.appendChild(modalContainer);

    // Load modal HTML
    await loadComponent('modal-container', 'modal.html');
});