"use strict";

var TEST_SERIES_PRINT_KIT_CARD_DS = {};

window.init = init();

function init() {
    updateTestSeriesPrintKitCardDataset();          // Update DS of test series print kit
    renderTestSeriesPrintKitCard();                 // Render card for each download kit
}

function renderTestSeriesPrintKitCard() {
    var html = "";
    $.each(TEST_SERIES_PRINT_KIT_CARD_DS, function(index, node) {
        var html_carousel_list = '', html_carousel_div = '';
        $.each(node.img_urls, function(idx, url) {
            html_carousel_list += `<li data-target="#myCarousel-${index}" data-slide-to="${idx}" ${idx == 0 ? 'class="active"': ''}></li>`;
            html_carousel_div += `
                <div class="carousel-item ${idx == 0 ? 'active': ''}">
                    <img src="${url}" alt="SliderImage" style="width:100%;">
                </div>`;
        });
        html += `
            <div class="col-sm-12 col-lg-3 col-md-6">
                <div class="card shadow">
                    <div class="card-body text-center" >
                        <div style="margin-bottom: 1em;">
                            <div id="myCarousel-${index}" class="carousel slide TS_kitSlide" data-ride="carousel">
                                <!-- Indicators -->
                                <ol class="carousel-indicators">
                                    ${html_carousel_list}
                                </ol>
                        
                                <!-- Wrapper for slides -->
                                <div class="carousel-inner">
                                    ${html_carousel_div}
                                </div>
                            </div>
                        </div>
                        <div class="h5">${node.title}</div>
                        <div class="small">
                            <table class="table table-sm table-responsive-xl ds_couponTable">
                                <tbody>
                                    <tr>
                                        <td>Language</td>
                                        <td>:</td>
                                        <td>${node.language}</td>
                                    </tr>
                                    <tr>
                                        <td>Source File</td>
                                        <td>:</td>
                                        <td>${node.source_file}</td>
                                    </tr>
                                    <tr>
                                        <td>Size</td>
                                        <td>:</td>
                                        <td>${node.size}</td>
                                    </tr>
                                    <tr>
                                        <td>Used For</td>
                                        <td>:</td>
                                        <td>${node.used_for}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div>
                            <a class="btn btn-outline-primary" style="width: 100%; margin-top: 1em;" href="${node.download_file_url}">
                                <span>Download&nbsp;<i class="fa fa-download" aria-hidden="true"></i></span>
                            </a>
                        </div>
                    </div>
                </div>
            </div>`;
    });
    $('#test_series_print_kit').html(html);
}

function updateTestSeriesPrintKitCardDataset() {
    TEST_SERIES_PRINT_KIT_CARD_DS = [
        {
            title: 'Test Series Coupons',
            language: 'English & Hindi',
            source_file: 'Psd & AI',
            size: '3.5x2 inch',
            used_for: 'Activation Key',
            download_file_url: 'https://www.dropbox.com/s/m23jr3j4wopium4/Coupon%20Design%20Template.zip?dl=1',
            img_urls: [
                'https://www.dropbox.com/s/ngcy4786w4u340h/Coupon.png?dl=1',
                'https://www.dropbox.com/s/yaf3hlx6yj4jvms/Coupon2.png?dl=1',
                'https://www.dropbox.com/s/157jo1k925rcagv/Coupon3.png?dl=1'
            ]
        },
        {
            title: 'Test Series Envelops',
            language: 'English & Hindi',
            source_file: 'Psd & AI',
            size: '4.33 x 6.693 inch',
            used_for: 'Activation Key',
            download_file_url: 'https://www.dropbox.com/s/7in1746e20dqirt/Envelope%20Design%20Template.zip?dl=1',
            img_urls: [
                'https://www.dropbox.com/s/xafup793ar5nfzo/Envelope.png?dl=1',
                'https://www.dropbox.com/s/b0jnszj06rid2la/Envelop2.png?dl=1'
            ]
        },
        {
            title: 'Test Series Posters',
            language: 'English & Hindi',
            source_file: 'Psd & AI',
            size: '11.69 x 16.53 inch',
            used_for: 'Advertisement',
            download_file_url: 'https://www.dropbox.com/s/zt841scd398h9hi/Poster%20Design%20Template.zip?dl=1',
            img_urls: [
                'https://www.dropbox.com/s/dhsfhnumpu2us7i/Poster.png?dl=1',
                'https://www.dropbox.com/s/vcaqj5h7eqnf9n6/Poster2.png?dl=1'
            ]
        },
        {
            title: 'Test Series Pamphlet',
            language: 'English & Hindi',
            source_file: 'Psd & AI',
            size: '5.827x8.267 inch',
            used_for: 'Advertisement',
            download_file_url: 'https://www.dropbox.com/s/y56vzi4il45q33r/Pamphlet%20Design%20Template.zip?dl=1',
            img_urls: [
                'https://www.dropbox.com/s/7af6hsch9wa3vr5/Pamphlet.png?dl=1'
            ]
        },
        {
            title: 'Test Series Brochure',
            language: 'English',
            source_file: 'PPT & Pdf',
            size: '13.333 x 7.50 inch',
            used_for: 'Advertisement',
            download_file_url: 'https://www.dropbox.com/s/pp8yv5aozo68cag/Test%20Series%20Brochure.zip?dl=1',
            img_urls: [
                'https://www.dropbox.com/s/dds29mi5i0c1r23/Brochure.png?dl=1'
            ]
        }
    ]
}