/* This script file is also used in iOS mWeb. So, please take sign off from the iOS team in case of any changes in this file */

let PDF_PATH = null;
let PDF_DOC = null;
let PAGE_NUMBER = 1;
let scale = 0.92;

function pdfViewer (ebook_temp_link, is_ios_mWeb = false) {
    let html = `
        <div id="pdf-viewer" style="display: flex; flex-direction: column; align-items: center; background-color: rgb(46, 44, 44); overflow: auto; height: 90vh;">
            <div id="pdf-tool-bar" style="display: flex; flex-direction: row; justify-content: center; padding: 12px; position: fixed; background-color: rgb(46, 44, 44); top: 0px; left:0px; width: 100%; border-radius: 4px 35px 0px 0px;">
                <button id="previous_page_btn" class="btn" style="color: white; background-color: #2372c6; margin-right: 8px;" onclick="prevPage()" disabled><i class="fa fa-arrow-left"></i></button>
                <button id="next_page_btn" class="btn" style="color: white; background-color: #2372c6; margin-right: 16px;" onclick="nextPage()"><i class="fa fa-arrow-right"></i></button>
                <div style="color: white; padding-top: 8px; font-family: Poppins;">Page: <span id="current-page">1</span> / <span id="page-count">1</span></div>
                <div style="margin-left: 8px; margin-right: 8px;">
                    <form id="search_page_form" onkeypress="keyPressOnSearch(event)">
                        <input class="form-control" type="number" id="page-num" value="1" min="1" placeholder="Type page number" style="margin-left: 8px; margin-right: 8px;">
                        <input type="submit" style="display: none;">
                    </form>
                </div>
                <button class="btn" style="color: white; background-color: #2372c6; margin-left: 8px; font-family: Poppins;" onclick="goToPage()" data-toggle="tooltip" data-placement="bottom" data-original-title="Go To Page">Go To</button>
                <button class="btn border border-secondary" style="background-color: white; margin-left: 8px; margin-right: 8px;" onclick="zoomIn()" data-toggle="tooltip" data-placement="bottom" data-original-title="Zoom In"><i class="fa fa-search-plus"></i></button>
                <button class="btn border border-secondary" style="background-color: white;" onclick="zoomOut()" data-toggle="tooltip" data-placement="bottom" data-original-title="Zoom Out"><i class="fa fa-search-minus"></i></button>
                <button id="show_full_screen_pdf" class="btn" onclick="toggleFullScreen()" style="margin-left: 8px;" data-toggle="tooltip" data-placement="bottom" data-original-title="Show Fullscreen"><i class="fa fa-expand"></i></button>
                <button id="hide_full_screen_pdf" class="btn" onclick="toggleFullScreen()" style="display: none; margin-left: 8px;" data-toggle="tooltip" data-placement="bottom" data-original-title="Hide Fullscreen"><i class="fa fa-compress"></i></button>
            </div>
            <canvas id="pdf-canvas" style="padding-top: 50px; margin-top: auto; margin-bottom: auto; pointer-events: none;"></canvas>
        </div>
    `;
    document.getElementById('pdf_container').innerHTML = html;
    // Reseting initializing pdf container
    document.getElementById('pdf-canvas').width = '0px';
    document.getElementById('pdf-canvas').height = '0px';
    PDF_PATH = ebook_temp_link;
    // Show loader while loading pdf.
    document.getElementById('pdf_loader').style.display = 'block';

    // Initialize the PDF.js viewer
    pdfjsLib.getDocument({ url: PDF_PATH }).promise.then((pdf) => {
        PDF_DOC = pdf;
        renderPage(is_ios_mWeb);
    });
}

function renderPage(is_ios_mWeb = false) {
    PDF_DOC.getPage(PAGE_NUMBER).then((page) => {
        const canvas = document.getElementById('pdf-canvas');
        const context = canvas.getContext('2d');
        let viewport = page.getViewport({ scale });
        // Calculate the scale based on container's width and height in case of mWeb for initial rendering of page.
        if (is_ios_mWeb) {
            const container = document.getElementById('pdf-viewer');
            const widthScale = container.offsetWidth / viewport.width;
            const heightScale = container.offsetHeight / viewport.height;
            // Use the smaller scale to fit the PDF within the container
            scale = Math.min(widthScale, heightScale);
            // Get the scaled viewport
            viewport = page.getViewport({ scale });
        }

        // Set the canvas dimensions to match the viewport size multiplied by the device pixel ratio
        // This ensures high resolution rendering, preventing blurriness
        canvas.width = viewport.width * window.devicePixelRatio;
        canvas.height = viewport.height * window.devicePixelRatio;

        // Set the CSS width and height to match the viewport dimensions for display on the screen
        // This determines the size of the canvas as it appears on the webpage
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        // Scale the context to handle high DPI screens
        context.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);

        // Render the page content on the canvas
        page.render({ canvasContext: context, viewport: viewport }).promise.then(() => {
            // Hide loader on pdf view.
            document.getElementById('pdf_loader').style.display = 'none';
        });
    });

    // Update page number input field and total page count
    document.getElementById('page-num').value = document.getElementById('current-page').textContent = PAGE_NUMBER;
    document.getElementById('page-count').textContent = document.getElementById('page-num').max = PDF_DOC.numPages;
}

function prevPage() {
    if (PAGE_NUMBER > 1) {
        PAGE_NUMBER--;
        // Show loader while loading pdf.
        document.getElementById('pdf_loader').style.display = 'block';
        renderPage();
        controlNextPreviousButton(PAGE_NUMBER);
    }
}

function nextPage() {
    if (PAGE_NUMBER < PDF_DOC.numPages) {
        PAGE_NUMBER++;
        // Show loader while loading pdf.
        document.getElementById('pdf_loader').style.display = 'block';
        renderPage();
        controlNextPreviousButton(PAGE_NUMBER);
    }
}

function goToPage() {
    let form_node = document.querySelector("#search_page_form");
        if (!form_node.checkValidity()) {
            form_node.querySelector('[type="submit"]').click();
            return;
        }
    let page_number = document.getElementById('page-num').value;
    if (page_number >= 1 && page_number <= PDF_DOC.numPages) {
        // Show loader while loading pdf.
        document.getElementById('pdf_loader').style.display = 'block';
        PAGE_NUMBER = parseInt(page_number);
        renderPage();
        controlNextPreviousButton(PAGE_NUMBER);
    }
}

function keyPressOnSearch (event) {
    if (event.key === 'Enter' || event.keyCode === 13) {
        goToPage();
        event.preventDefault();
        return;
    }
}

function zoomIn() {
    autoAdjustCanvas();
    scale += 0.1;
    renderPage();
}

function zoomOut() {
    if (scale > 0.2) {
        autoAdjustCanvas();
        scale -= 0.1;
        renderPage();
    }
}

function autoAdjustCanvas () {
    let container = document.getElementById('pdf-viewer');
    container.style.alignItems = document.getElementById('pdf-canvas').offsetWidth >= container.offsetWidth ? 'flex-start' : 'center';
}

function controlNextPreviousButton(page_number) {
    document.getElementById('previous_page_btn').disabled = page_number === 1 ? true : false;
    document.getElementById('next_page_btn').disabled = page_number === PDF_DOC.numPages ? true : false;
}

// Toogle browser screeen
function isFullScreen () {
    return (document.fullScreenElement && document.fullScreenElement !== null)
        || document.mozFullScreen
        || document.webkitIsFullScreen;
}

function requestFullScreen () {
    let element = document.getElementById('pdf-viewer');
    document.getElementById('show_full_screen_pdf').style.display = 'none';
    document.getElementById('hide_full_screen_pdf').style.display = 'block';
    if (element.requestFullscreen)
        element.requestFullscreen();
    else if (element.msRequestFullscreen)
        element.msRequestFullscreen();
    else if (element.mozRequestFullScreen)
        element.mozRequestFullScreen();
    else if (element.webkitRequestFullscreen)
        element.webkitRequestFullscreen();
}

function exitFullScreen () {
    document.getElementById('show_full_screen_pdf').style.display = 'block';
    document.getElementById('hide_full_screen_pdf').style.display = 'none';
    if (document.exitFullscreen)
        document.exitFullscreen();
    else if (document.msExitFullscreen)
        document.msExitFullscreen();
    else if (document.mozCancelFullScreen)
        document.mozCancelFullScreen();
    else if (document.webkitExitFullscreen)
        document.webkitExitFullscreen();
}

function toggleFullScreen () {
    let element = document.getElementById('pdf-viewer');
    if (isFullScreen()) {
        exitFullScreen();
    }
    else {
        requestFullScreen(element || document.documentElement);
    }
}

// Enable horizontal scrolling when the device width is 380px or less.
document.addEventListener('DOMContentLoaded', function() {
    if(window.innerWidth <= 380) {
        const pdf_toolbar_container = document.getElementById('pdf-tool-bar');
        pdf_toolbar_container.style.overflowX = 'auto';
        pdf_toolbar_container.style.justifyContent = 'start';
    }
});

// Add event listerner to adjust auto zoom on full screen change.  
document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement) {
        scale = 1.2;
        document.getElementById('pdf-tool-bar').style.borderRadius = '0px';
    } else {
        scale = 0.92;
        document.getElementById('pdf-tool-bar').style.borderRadius = '4px 35px 0px 0px';
    }
    document.getElementById('pdf-viewer').style.alignItems = 'center';
    renderPage();
});