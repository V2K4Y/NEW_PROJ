// Slide toggle for explanation function

//window.onload = init_trumbowyg();
let editor;
let img_container_for_data_transfer = undefined;
let trumbowyg_image_cropper = undefined;
let IMG_OBJ, IMG_HEIGHT, IMG_WIDTH;
let INIT_IMG_HEIGHT, INIT_IMG_WIDTH;
window.onload = renderTrumbowygCustomModalsAndImportScript();

function init_trumbowyg(t_elements, custom_option={}) {
    /*
    Here we use custom_option to enable the options manually where we need.
    Structure of custom_option:
    {
        enable_fullscreen_option: <boolean>,
        global_tagging_customized_option: <boolean>,
        fontsize: <boolean>                         // Requires importing "trumbowyg.fontsize.min.js" from any suitable CDN/provider (e.g. "https://cdnjs.cloudflare.com/ajax/libs/Trumbowyg/2.26.0/plugins/fontsize/trumbowyg.fontsize.min.js") as a script for proper functionality
    }
    */
    initializeTrumbowygCleanPastePlugin();
    // initialize trumbowyg elements
    $.each(t_elements, function (_, elem_id) {
        $(elem_id).trumbowyg(createOption(elem_id, custom_option)).on('tbwchange ', function () {
            addUpdateTooltipOnTrumbowygEditorContentImages();
        }).on('tbwopenfullscreen', function () {
            $('.trumbowyg-fullscreen img').each((_, img_node) => {
                $(`#${$(img_node).attr('aria-describedby')}`).addClass('fullscreen_tooltip');
            });
            $(elem_id).siblings('.trumbowyg-button-pane').removeClass('trumbowyg_sticky_button_pane').css('width', '');
            $('.trumbowyg-editor').css('margin-top', '');
        }).on('tbwclosefullscreen', function () {
            $('.tooltip').removeClass('fullscreen_tooltip');
        }).on('tbwinit', function() {
            let target_node = $(elem_id).parent().parent()[0];
            (new MutationObserver((mutations ) => mutations.forEach((mutation) => {
                addUpdateTooltipOnTrumbowygEditorContentImages();
            }))).observe(target_node, {
                attributesList: ["style"], // Only the "style" attribute
                attributeOldValue: true,   // Report also the oldValue
            });
        });
        $(elem_id).parent().parent().parent().fadeIn(1000);
    });
    $('.trumbowyg-editor').on('mousedown', 'img', function() {
        IMG_OBJ = this;
        INIT_IMG_WIDTH = $(this).width();
        INIT_IMG_HEIGHT = $(this).height();
        $(IMG_OBJ).closest('.trumbowyg-box').parent().find('.set_book_type_image_dimension, .improve_image_quality, .crop_image_quality').parent().show();
    });
    
    $('.trumbowyg-editor').on('focusout', 'canvas', function() {
        IMG_WIDTH = $(this).width() - 10;
        IMG_HEIGHT = $(this).height() - 10;

        if (IMG_HEIGHT !== INIT_IMG_HEIGHT || IMG_WIDTH !== INIT_IMG_WIDTH)  {
            $($(this).closest('.trumbowyg-box').find('.set_book_type_image_dimension')).trigger('mousedown');
        }
        hideFeatures();
    });

    $('#set_dimension_modal_container').on('hidden.bs.modal', function () {
        updateImageTagAttribute(IMG_OBJ);
    });
    makeToolbarStickyAtTop();
    $('.trumbowyg-base64-button').on('click', () => {
        $('.trumbowyg-modal-box .trumbowyg-modal-title').html('Upload Image');
        $('.trumbowyg-modal-box').find('input[name=alt]').parent().hide();
    });
}

function addUpdateTooltipOnTrumbowygEditorContentImages() {
    // Handler for adding tooltip on image.
    function isInViewport(el) {
        if ($(el).parents(".trumbowyg-fullscreen").length === 1) {
            return true;
        }
        // Checking if particular element is in viewport or not.
        let top = el.offsetTop;
        let left = el.offsetLeft;
        let width = el.offsetWidth;
        let height = el.offsetHeight;

        while(el.offsetParent) {
            el = el.offsetParent;
            top += el.offsetTop;
            left += el.offsetLeft;
        }
        return (top < (window.pageYOffset + window.innerHeight) && left < (window.pageXOffset + window.innerWidth) && (top + height) > window.pageYOffset && (left + width) > window.pageXOffset);
    }

    function isToolTipInitialized(element_node) {
        // Checking if tooltip initialized.
        if ($(element_node).attr('aria-describedby') && document.getElementById($(element_node).attr('aria-describedby'))) {
            return true;
        }
        return false;
    }

    function addImageDimensionTooltip(img_node) {
        function initializeTooltip(element_node, text, remove_callback=null) {
            function onRemove(element, callback) {
                let parent = element.parentNode;
                const option_parent_node = $(element).parents('.single_option')[0];

                if (!parent) throw new Error("The node must already be attached");

                let obs = new MutationObserver(mutations => {
                    for (let mutation of mutations) {
                        for (let el of mutation.removedNodes) {
                            if ((el === element) || (option_parent_node && el === option_parent_node)) {
                                obs.disconnect();
                                callback();
                            }
                        }
                    }
                });
                obs.observe(parent, {
                    childList: true
                });
                if (option_parent_node) {
                    obs.observe(option_parent_node.parentNode, {
                        childList: true
                    });
                }
            }
            $(element_node).attr('data-toggle', 'tooltip').attr('title', text).attr('data-trigger', 'manual').attr('data-placement', 'right');
            $(element_node).on('shown.bs.tooltip', function () {
                let element_tooltip_id_selector = `#${$(element_node).attr('aria-describedby')}`;
                console.log(`Added tooltip ${element_node.tagName}: ${element_tooltip_id_selector}`);
                onRemove(element_node, () => {
                    console.log(`Remove tooltip ${element_node.tagName}: ${element_tooltip_id_selector}`);
                    $(element_tooltip_id_selector).remove();
                    if (remove_callback) {
                        remove_callback();
                    }
                });
                if ($(element_node).parents(".trumbowyg-fullscreen").length === 1) {
                    $(element_tooltip_id_selector).addClass('fullscreen_tooltip');
                }
            }).tooltip("show"); 
        }
    
        function getTooltipData(element_node) {
            let tooltip_data_items = [`Current dimension: ${element_node.width} X ${element_node.height}`];
            if (element_node.tagName === 'CANVAS') {
                let height = element_node.height;
                let width = element_node.width;
                if (element_node.style.height) {
                    height = parseInt(element_node.style.height.split("px")[0]);
                    width = parseInt((height / element_node.height) * element_node.width);
                }
                tooltip_data_items = [`Current dimension: ${width - 10} X ${height - 10}`];
                for (let data_tag of ['book_with_2_col', 'book_with_3_col']) {
                    if (IMG_OBJ.dataset[data_tag]) {
                        if (element_node.dataset[data_tag] !== IMG_OBJ.dataset[data_tag]) {
                            element_node.dataset[data_tag] = IMG_OBJ.dataset[data_tag];
                        }
                    }
                }
            }
            if (element_node.dataset.book_with_3_col) {
                let data = JSON.parse(element_node.dataset.book_with_3_col);
                tooltip_data_items.push(`Book with 3 column: ${data[0]} X ${data[1]}`);
            }
            if (element_node.dataset.book_with_2_col) {
                let data = JSON.parse(element_node.dataset.book_with_2_col);
                tooltip_data_items.push(`Web/Mweb/Book with 2 column: ${data[0]} X ${data[1]}`);
            }
            return tooltip_data_items.join('\n');
        }
    
        function updateTooltipData(element_node) {
            // Updating tooltip data.
            $(`#${$(element_node).attr('aria-describedby')} .tooltip-inner`).text(getTooltipData(element_node));
        }
    
        function main(element_node) {
            initializeTooltip(element_node, getTooltipData(element_node), () => {
                $('canvas').each((_, canvas_node) => {
                    if(canvas_node.id && canvas_node.id.includes("trumbowyg-resizimg")) {
                        initializeTooltip(canvas_node, getTooltipData(canvas_node), addUpdateTooltipOnTrumbowygEditorContentImages);
                        (new MutationObserver((m) => [...m].forEach(() => {
                            console.log("Canvas resized");
                            updateTooltipData(canvas_node);
                        }))).observe(canvas_node, {
                            attributesList: ["style"], // Only the "style" attribute
                            attributeOldValue: true,   // Report also the oldValue
                        });
                    }
                });
            });
        }
    
        if (img_node.height === 0) {
            img_node.onload = () => { main(img_node) }
        } else {
            main(img_node);
        }
    }

    if (!WHITELABEL_PRIVILEDGE_CLIENT) return;

    $('.trumbowyg-editor img').each((_, img_node) => {
        if (isInViewport(img_node)) {
            if (!isToolTipInitialized(img_node)) {
                addImageDimensionTooltip(img_node);
            } else {
                $(img_node).tooltip("update");
            }
        } else {
            if (isToolTipInitialized(img_node)) {
                console.log("tooltip removed for image:", img_node);
                $(img_node).tooltip('dispose').removeAttr('data-toggle');
            }
        }
    });
}

$(window).on('scroll', addUpdateTooltipOnTrumbowygEditorContentImages);

function btnFunc(x) {
    x = x.split('*');
    node = $(x[0]).parent().find('.trumbowyg-editor');
    node.append(x[1]);
}

function getBtn(id, tt) {
    return {
        fn: btnFunc,
        text: tt,
        param: (id + '*' + tt)
    }
}

function getBookTypeButton(id, tt) {
    let img_size_text_mapping = {
        "book_with_2_col": "Web/Mweb/Book with 2 column",
        "book_with_3_col": "Book with 3 column"
    };
    return {
        fn: updateSizeTag,
        text: `<small>${img_size_text_mapping[tt]}</small>`,
        param: (tt),
        hasIcon: false
    }
}

function updateSizeTag(type, image_obj = null) {
    image_obj = image_obj ? image_obj : IMG_OBJ;
    let column_image_dimensions = {
        'book_with_2_col': {
            'img_max_width': 2.78,
            'column_width': 3.3
        },
        'book_with_3_col': {
            'img_max_width': 1.6133333333333333,
            'column_width': 2.1333333333333333
        }
    }
    let textarea_id = $(image_obj).closest('.trumbowyg-editor').next().attr('name');
    if (['passage', 'question', 'options'].includes(textarea_id) && IMG_WIDTH > (column_image_dimensions[type]['img_max_width'] * 96)) {
        alert(`Maximum image width should be ${Math.trunc(column_image_dimensions[type]['img_max_width'] * 96)}px`);
        return false;
    } else if (['explanation', 'sol_passage', 'short_explanation', 'ans'].includes(textarea_id) && IMG_WIDTH > (column_image_dimensions[type]['column_width'] * 96)) {
        alert(`Maximum image width should be ${Math.trunc(column_image_dimensions[type]['column_width'] * 96)}px`);
        return false;
    }
    $(image_obj).attr(`data-${type}`, JSON.stringify([IMG_WIDTH,IMG_HEIGHT]));
    updateImageTagAttribute(image_obj);
    $('.trumbowyg-editor').trigger('keyup'); // keyup is required because editor does not detect the replacement of image with shortcode.
    $(image_obj).parent().closest('div').parent().find('.set_book_type_image_dimension').parent().hide();
    return true;
}

function updateImageTagAttribute(image_obj) {
    let img_css_property_ds = {
        "max-width": '',
        "max-height": '',
        "width": '',
        "height": ''
    }
    if (image_obj.dataset.book_with_2_col !== undefined) {
        let col_2_img_dimensions = JSON.parse(image_obj.dataset.book_with_2_col);
        img_css_property_ds = {
            "max-width": col_2_img_dimensions[0],
            "max-height": col_2_img_dimensions[1],
            "width": col_2_img_dimensions[0],
            "height": col_2_img_dimensions[1]
        };
    }
    $(image_obj).removeAttr('width').removeAttr('height');
    $(image_obj).css(img_css_property_ds);
}

function createOption(id, custom_option) {
    let create_option = {
        btns: [
            ['strong', 'em', 'underline', '|'],
            ['superscript', 'subscript'],
            ['unorderedList', 'orderedList'],
            ['align'],
            ['symbols'],
            ['removeformat'],
            ['mathml'],
            ['latexInput'],
            ['link'],
            ['insertTable'],
            ['base64']
        ],
        plugins: {
        },
        btnsDef: {
            symbols: {
                dropdown: ['sum', 'delta', 'theta', 'Omega', 'phi', 'lambda', 'nu', 'cap_lambda', 'eta', 'psi', 'pi', 'omega', 'tau',
                    'proportion', 'infinity', 'degree', 'angstrom', 'alpha', 'beta', 'gamma', 'rupee', 'sqrt',
                    'x01', 'x02', 'x03', 'x04', 'integral', 'implication', 'micro', 'plus_minus', 'rho', 'therefore',
                    'since', 'for_all', 'division'],
                title: '&Darr;',
                hasIcon: false
            },
            align: {
                dropdown: ['justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull'],
                title: 'Align text',
                ico: 'justifyLeft',
                hasIcon: true
            },
            latexInput: {
                fn: function(obj) {
                    // Make sure to empty the textarea data
                    $('#latex_modal_container textarea').val('');
                    // Update the id of the triggere ID. Later it will be used to route the text into the correct container
                    $('#latex_modal_container .triggerer_trumbowyg_id').html(id);
                    // Show the modal
                    $('#latex_modal_container textarea').focus();
                    $('#latex_modal_container').modal('show');
                },
                title: 'Input LaTeX',
                text: '<span>T<sub>E</sub>X</span>',
                class: 'latex_button',
                hasIcon: false
            },
            insertTable: {
                fn: function() {
                    $('#insert_table_modal_container .triggerer_trumbowyg_id').html(id);
                    $('#insert_table_modal_container').modal('toggle');
                  },
                  title: 'Insert Table',
                  text: '<i class="fa fa-table" aria-hidden="true"></i>',
                  class: 'insert_table_button',
                  hasIcon: false
            },
            base64: {
                title: 'Upload image',
                text: '<i class="fa fa-picture-o" aria-hidden="true"></i>',
                hasIcon: false
            },
            sum: getBtn(id, '&Sum;'),
            delta: getBtn(id, '&Delta;'),
            theta: getBtn(id, '&theta;'),
            Omega: getBtn(id, '&Omega;'),
            omega: getBtn(id, '&omega;'),
            phi: getBtn(id, '&Phi;'),
            lambda: getBtn(id, '&lambda;'),
            cap_lambda: getBtn(id, '&Lambda;'),
            eta: getBtn(id, '&eta;'),
            psi: getBtn(id, '&Psi;'),
            pi: getBtn(id, '&pi;'),
            tau: getBtn(id, '&tau;'),
            proportion: getBtn(id, '&prop;'),
            infinity: getBtn(id, '&infin;'),
            degree: getBtn(id, '&deg;'),
            angstrom: getBtn(id, '&angst;'),
            alpha: getBtn(id, '&alpha;'),
            beta: getBtn(id, '&beta;'),
            gamma: getBtn(id, '&gamma;'),
            rupee: getBtn(id, '&#8377;'),
            sqrt: getBtn(id, '&#8730;'),
            x01: getBtn(id, '&#8712;'),
            x02: getBtn(id, '&#8800;'),
            x03: getBtn(id, '&#8804;'),
            x04: getBtn(id, '&#8805;'),
            integral: getBtn(id, '&#8747;'),
            implication: getBtn(id, '&#8658;'),
            micro: getBtn(id, '&#956;'),
            plus_minus: getBtn(id, '&#177;'),
            rho: getBtn(id, '&#961;'),
            nu: getBtn(id, '&#957;'),
            therefore: getBtn(id, '&#8756;'),
            for_all: getBtn(id, '&#8704;'),
            division: getBtn(id, '&#247;'),
            since: getBtn(id, '&#8757;'),
            book_with_2_col: getBookTypeButton(id,'book_with_2_col'),
            book_with_3_col: getBookTypeButton(id, 'book_with_3_col')
        },
        autogrow: true,
        semantic: {
            // trumbowyg replaces <div> tag by <p> tag for semantic purpose but sometimes it is important to use div as a block level element
            // because <p> tag cannot include anyother block level element. For e.g. <table> cannot be nested inside a <p> tag as both are block level element
            // hence we are changing semantic of trumbowyg for div tag. Now trumbowyg will not replace <div> by <p> tag, as mentioned here 
            // https://alex-d.github.io/Trumbowyg/documentation/#semantic
            'div': 'div'  // Editor does nothing on div tags now
        },
        lang: getCookie('lang') === '15' ? 'ar' : 'en'
    };

    if (custom_option.enable_fullscreen_option === true){
        create_option['btns'].push(['fullscreen']);
    }

    if (custom_option.fontsize === true) {
        create_option['btns'].push(['fontsize']);
        create_option['plugins']['fontsize'] = {
            sizeList: [
                '8pt',
                '9pt',
                '10pt',
                '11pt',
                '12pt',
                '13pt',
                '14pt',
                '18pt',
                '22pt',
            ],
            allowCustomSize: false
        }

    }

    if (custom_option.global_tagging_customized_option === true){
        create_option['btns'].push(['customizeItems']);
        create_option['btnsDef']['customizeItems'] = {
            fn: function(obj) {
                // Make sure to empty the textarea data
                $('.empty-input ').val('');
                $('#border_enable').prop("checked", false);
                $('.article_table, .simple_table, .option_table').html('');
                // Update the id of the triggere ID. Later it will be used to route the text into the correct container
                $('#customItem_modal_container .triggerer_trumbowyg_id').html(id);
                // Show the modal
                $('#customItem_modal_container').modal('show');
            },
            title: 'Customized Article Items',
            text: '<span><i class="fa fa-plus-square fa-lg" aria-hidden="true"></i></span>',
            class: 'customItem_button',
            hasIcon: false
        };
    }

    if (custom_option.viewHTML === true){
        create_option['btns'].push(['viewHTML']);
    }
    if (custom_option.image_resize_options === true){
        create_option['btns'].push(['image_size']);
        create_option['btns'].push(['setBookTypeImageDimension']);
        create_option['btns'].push(['imageImprovement']);
        create_option['btns'].push(['imageCrop']);

        create_option['btnsDef']['setBookTypeImageDimension'] = {
            fn: function() {
                $('#set_dimension_modal_container').modal('show');
            },
            title: 'Set Image Dimension',
            text: '<i class="fa fa-compress"></i>',
            class: 'set_book_type_image_dimension',
            hasIcon: false
        },

        create_option['btnsDef']['imageImprovement'] = {
            fn: function() {
                $('#image_improvement_modal_container').modal('show');
            },
            title: 'Improve Image Quality',
            text: '<i class="fa fa-adjust"></i>',
            class: 'improve_image_quality',
            hasIcon: false
        },

        create_option['btnsDef']['imageCrop'] = {
            fn: function() {
                $('#image_crop_modal_container').modal('show');
            },
            title: 'Crop Image',
            text: '<i class="fa fa-crop"></i>',
            class: 'crop_image_quality',
            hasIcon: false
        },

        create_option['plugins']['resizimg'] = {
            minSize: 30,
            step: 2,
        };
        $('#set_dimension_modal_container').on('hidden.bs.modal', function () {
            $(this).find('select').prop("selectedIndex", -1);
            $(this).find("input").val('');
            $(this).find('.set_dimension_checkbox, .set_2_col_dimension_checkbox').remove();
            $('#dimension_width, #dimension_height').parent().show();
        });
        hideFeatures();
        $('#set_dimension_modal_container').find('select').prop("selectedIndex", -1);
    }

    if ((custom_option.hasOwnProperty('lang') && custom_option.lang == '15') || create_option['lang'] === 'ar') {
        for (const iterator of $('textarea')) {
            $(iterator).parent().parent().attr('dir', 'rtl').css('text-align', 'start');
        }
    } else {
        for (const iterator of $('textarea')) {
            $(iterator).parent().parent().attr('dir', 'ltr').css('text-align', 'start');
        }
    }

    return create_option;
}

function hideFeatures() {
    $('.set_book_type_image_dimension, .improve_image_quality, .crop_image_quality').parent().hide();
}

function updateImageFilesData(base64_data, container_name) {
    $(IMG_OBJ).attr('src', base64_data)
    $('.trumbowyg-editor').trigger('keyup'); // keyup is required because editor does not detect the replacement of image with shortcode.
    $(`#${container_name}`).modal('toggle');
}

function getTrumbowygFileName(extension) {
    return `${Date.now().toString()}${Date.now().toString()}.${extension}`;
}

function cleanHtmlAndMakeTableResponsive(html) {
    /*
    This function has 2 responsibilities:
        STEP 1 - Remove inline CSS from pasted text
        STEP 2 - Make table responsive by adding div wrapper with table-responsive class
    */

    /* STEP 1 - Remove inline CSS from pasted text */
    // Remove inline css from text-editor when paste event occur on trumbowyg editor. 
    // Trumbowyg editor will be enabled if 'toggle to html' will be clicked. Initially editor will be trumbowyg editor
    // trumbowyg editor provides a way to do the same but to use its option, we need to define a font size in CSS.
    // For more info check https://alex-d.github.io/Trumbowyg/documentation/#remove-format-pasted

    if (typeof(html) === 'object') {
        $(html).find('*').each(function () {
            if ($(this).attr('id') === 'last_focused_node' && !$(this).hasClass('eg_it') && $(this).parents('.eg_it').length == 0) {
                // Remove style only those text which is pasted not for all
                $(this).siblings().addBack().find("*").addBack().removeAttr("style");
            }

            /* STEP 2 - Make table responsive */
            // Remove div wrapper with 'table-responsive' class from table tag if present because in the next step we are anyway wrapping it with 'table-responsive'.
            // So for it to generalize in cases when already present, we are removing by default.
            // Make table responsive by adding 'table-responsive' class in parent <div> tag. 
            // <div> wrapper with 'table-responsive' class is used to wrap table as bootstrap v3 is used in the file where table will be injected
            if ($(this).hasClass('eg_it')) {
                let table_responsive_html = `
                    <div class="table-responsive"></div>`;
                $(table_responsive_html).insertBefore($(this));
                $(this).prev().html($(this));
            }
        });
    } else {
        html = html.replace(/<(.+?)style="(.|\s)*?"(.*?)>/g, '<$1$3>');
        /* STEP 2 - Make table responsive */
        // Remove div wrapper with 'table-responsive' class from table tag if present because in the next step we are anyway wrapping it with 'table-responsive'.
        // So for it to generalize in cases when already present, we are removing by default.
        html = html.replace(/<div class="table-responsive"\s*>\s*<table(.*?)>((.|\s)*?)<\/table>\s*<\/div>/g, '<table$1>$2</table>');
        // Make table responsive by adding 'table-responsive' class in parent <div> tag. 
        // <div> wrapper with 'table-responsive' class is used to wrap table as bootstrap v3 is used in the file where table will be injected
        html = html.replace(/<table(.*?)>((.|\s)*?)<\/table>/g, '<div class="table-responsive"><table$1>$2</table></div>');
        return html;
    }
}

function initializeTrumbowygCleanPastePlugin() {
    // trumbowyg plugin to clean html on paste event and make table responsive.
    $.extend(true, $.trumbowyg, {
        plugins: {
            cleanPaste: {
                init: function (trumbowyg) {
                    trumbowyg.pasteHandlers.push(function () {
                        setTimeout(function () {
                            try {
                                /*
                                On pasting in the editor cursor was going to the starting of the content because complete html is pasting again after cleaning so we applied a hacky approach and
                                what we are doing is that we are adding an id to the last focused node(pasted element) before cleaning of the HTML content so that we can take that element after cleaning and
                                can set the cursor after that element.
                                */
                                trumbowyg.doc.getSelection().focusNode.parentNode.id = "last_focused_node";
                                // Cleaning HTML content.
                                cleanHtmlAndMakeTableResponsive(trumbowyg.$ed);
                                // Removing id after cleaning.
                                let last_focus_node = document.getElementById("last_focused_node");
                                last_focus_node.removeAttribute('id');
                                let range = trumbowyg.doc.createRange();
                                range.setStartAfter(last_focus_node);
                                range.setEndAfter(last_focus_node);
                                trumbowyg.doc.getSelection().removeAllRanges();
                                trumbowyg.doc.getSelection().addRange(range);
                            } catch (c) {
                            }
                        }, 0);
                    });
                }
            }
        }
    });
}

/*
Also for cases when no answer is selected, we trigger the javascript to disable the selected Index for answer.
This helps to avoid cases when there is no answer, and content team edited the question in hurry without selecting the answer index.
Also it will prevent highlighting a default option when there exists no answer in Database (default cases that needs to be fixed later).
*/

// MathJax inline configuration
MathJax.Hub.Config({
    mml: {
        parseAs: 'xml',
        forceReparse: false,
        parseError: function (node) {
        this.error(this.adaptor.textContent(node).replace(/\n.*/g, ''));
        }
    }
});

function insertIntoEditor(arg) {
    let formula_input = document.getElementsByName("formulas");
    console.log('formula_input');
    console.log(formula_input);
    if(formula_input[0]){
        formula_input[0].value = arg;
        $(".trumbowyg-modal-submit").trigger('click');
    }
    $('#mathEditorCointainerDiv').css('display', 'none');
}

function closeMathModel() {
    $('.trumbowyg-modal-reset').trigger('click');
    $('#mathEditorCointainerDiv').css('display', 'none');
}

function submitLatexInput() {
    // Get input container id in which the text has to be routed
    let triggerer_trumbowyg_id = $('#latex_modal_container .triggerer_trumbowyg_id').html();
    // Earlier below insertion was done using "exec" command. Bu it was having some side-effects like sometimes extra html tags were getting introduced
    // So currently we are going with appending at end, as a less friendly method, just to preseve the original text formatting.
    let current_html = $(triggerer_trumbowyg_id).trumbowyg('html');
    let text_area_html = $('#latex_modal_container textarea').val();
    // We remove the white-spacing only bwteen "start if tag and first character" and "last chracter and end tag". E.g. <p>\n Hello\nWorld\n </p>
    // In the example above we remove the new line before "Hello" and after "World" but preserved everything in between.
    // Its done because we would be converting newlines to <br /> tags. And for that reason we need only valid whitespaces to preserve the real alignment.
    text_area_html = text_area_html.replace(/(<(pre|script|style|textarea)[^]+?<\/\2)|(^|>)\s+|\s+(?=<|$)/g, "$1$3");           // Regex source: https://stackoverflow.com/a/40026669/6554681
    // Covert the newline to <br/> tags to preserve alignment in HTML
    text_area_html = text_area_html.replace(/(?:\r\n|\r|\n)/g, '<br />');
    // Wrap the content in a HTML tag. Otherwise Trumbowyg will wrap every newline character with a Paragaraph tag through its function "semanticCode()"
    // That would lead to the destruction of LaTeX code.
    text_area_html = `<div>${text_area_html}</div>`;
    // Update the new HTML in textarea
    let new_html = current_html + text_area_html;
    $(triggerer_trumbowyg_id).trumbowyg('html', new_html);
    // Close the modal
    $('#latex_modal_container').modal('hide');
}

function setBookTypeImageDimension() {
    if ($('#set_2_col_dimension_checkbox').prop('checked')) {
        $(IMG_OBJ).removeData($('#book_type').val());
    }
    let modal_close = false;
    if ((IMG_HEIGHT && IMG_WIDTH && $('#book_type').val()) && (IMG_HEIGHT > 0 && IMG_WIDTH > 0)){
        if (!$('#set_2_col_dimension_checkbox').prop('checked')) {
            IMG_HEIGHT = parseInt($('#dimension_height').val());
            IMG_WIDTH = parseInt($('#dimension_width').val());
        }
        if($('.set_dimension_checkbox input').prop('checked') || $('#set_2_col_dimension_checkbox').prop('checked')) {
            $('.single_option').each((index, single_option_obj) => {
                if($(single_option_obj).find('img').length <= 0 || $(single_option_obj).find('img').length >= 2) {
                    alert('All options must contain only one image.')
                    modal_close = true;
                    return false;
                }
                if ($(single_option_obj).find('p').text().trim().length > 0) {
                    alert('All options must contains only images text is not allowed.')
                    modal_close = true;
                    return false;
                }
            });
            if (!modal_close) {
                $('.single_option img').each((index, image_obj) => {
                    modal_close = updateSizeTag($('#book_type').val(), image_obj);
                });
            }
        } else {
            modal_close = updateSizeTag($('#book_type').val(), IMG_OBJ);
        }
    } else {
        alert("Please fill all values and it should be greater than 0.");
        $('#dimension_height').val('');
        $('#dimension_width').val('');
    }
    if (modal_close) {
        $('#set_dimension_modal_container').modal('toggle');
        return;
    }
}

function fillBookTypeImageDimension(type) {
    let image_height_width = IMG_OBJ.dataset[type];
    if (image_height_width === undefined) {
        $('#dimension_width').val($(IMG_OBJ).width());
        $('#dimension_height').val($(IMG_OBJ).height());
        return;
    }
    image_height_width = JSON.parse(image_height_width);
    if (image_height_width) {
        let dimension_height = image_height_width[1];
        let dimension_width = image_height_width[0];
        $('#dimension_height').val(dimension_height);
        $('#dimension_width').val(dimension_width);
        if (dimension_width/dimension_height !== $(IMG_OBJ).width()/$(IMG_OBJ).height()) {
            $('#maintain_aspect_ratio_checkbox').prop('checked', false);
        }
    }
}

function submitCustomizedItemInput(){
    // Get input container id in which the text has to be routed
    let triggerer_trumbowyg_id = $('#customItem_modal_container .triggerer_trumbowyg_id').html();
    // Earlier below insertion was done using "exec" command. Bu it was having some side-effects like sometimes extra html tags were getting introduced
    // So currently we are going with appending at end, as a less friendly method, just to preseve the original text formatting.
    let current_html = $(triggerer_trumbowyg_id).trumbowyg('html');
    let text_area_heading = $('#heading').val();
    let text_area_content = $('#content').val();
    let simple_table = $('.simple_table').html();
    let option_table = $('.option_table').html();
    let text_area_hint = $('#hint').val();
    let new_custom_item_html = current_html;

    $.each($(".article_table")[0].getElementsByTagName('th'), function(_,th){
        th.innerHTML = `<b>${th.innerHTML}</b>`
    })
    let article_table = $('.article_table').html();

    function filterHtml(html_string){
        return html_string.replace(/(<(pre|script|style|textarea)[^]+?<\/\2)|(^|>)\s+|\s+(?=<|$)/g, "$1$3").replace(/(?:\r\n|\r|\n)/g, '<br />');
    }

    new_custom_item_html += text_area_heading ? `<table eg_article_item="eg_article_heading"><tbody><tr><td style="background-color:#b4241f; color:white; padding:5px; width: fit-content;"><b>${filterHtml(text_area_heading)}</b></td></tr></tbody></table>` : '';
    new_custom_item_html += text_area_content ? `<table eg_article_item="eg_article_content"><tbody><tr><td style="background-color:#e8e3e3; padding:5px; width: fit-content;">${filterHtml(text_area_content)}</td></tr></tbody></table>` : '';
    new_custom_item_html += text_area_hint ? `<table border="1" eg_article_item="eg_article_hint"><tbody><tr><td style="color:white; background-color:#b4241f; padding-right:5px; padding-left:5px; padding-top:2px; padding-bottom:2px;"><b>Hint</b></td><td style="padding:5px;">${filterHtml(text_area_hint)}</td></tr></tbody></table>` : '';
    new_custom_item_html += article_table ? `${filterHtml(article_table)}` : '';
    new_custom_item_html += simple_table ? `${filterHtml(simple_table)}` : '';
    new_custom_item_html += option_table ? `${filterHtml(option_table)}` : '';
    $(triggerer_trumbowyg_id).trumbowyg('html', new_custom_item_html);
    // Close the modal
    $('#customItem_modal_container').modal('hide');
}

function maintainTrumbowygAspectRatioWidth(target_width) {
    let aspect_ratio = $(IMG_OBJ).width() / $(IMG_OBJ).height();
    return parseInt(target_width / aspect_ratio);
}

function maintainTrumbowygAspectRatioHeight(target_height) {
    let aspect_ratio = $(IMG_OBJ).width() / $(IMG_OBJ).height();
    return parseInt(target_height * aspect_ratio);
}

$('#latex_modal_container').on('shown.bs.modal', function () {
    // Event listener to automatically highlight the cursor in the text-area
    $('#latex_modal_container textarea').focus();
});

$('#set_dimension_modal_container').on('shown.bs.modal', function () {
    if ($(IMG_OBJ).closest('.single_option').length) {
        let checkbox_html = `
        <div class="form-group row set_dimension_checkbox mt-2" style="margin-bottom: 0px;">
            <label class="col-form-label col-sm-5">For All Options:</label>
            <div class="col-md-7 pl-0">
                <input id="set_dimension_checkbox" class="mt-2" name="set_dimension_checkbox" type="checkbox">
                <div class="small text-muted"> Set dimensions for all images present in all options.</div>
            </div>
        </div>
        <div class="form-group row set_2_col_dimension_checkbox mt-2" style="margin-bottom: 0px;">
            <label class="col-form-label col-sm-5">Autoset For 2 Col Options:</label>
            <div class="col-md-7 pl-0">
                <input id="set_2_col_dimension_checkbox" class="mt-2" name="set_2_col_dimension_checkbox" onchange="setDimensionsFor2colOption(this)" type="checkbox">
                <div class="small text-muted">Auto set dimensions for 2 coloum options. For this please insert a single image into each of the options, without including any accompanying text.</div>
            </div>
        </div>
        `;
        $('#set_dimension_modal_container .modal-body .container').append(checkbox_html);
    }
    $('#dimension_width').val($(IMG_OBJ).width());
    $('#dimension_height').val($(IMG_OBJ).height());
    $('#aspect_ratio_checkbox_div').show();
    $('#maintain_aspect_ratio_checkbox').prop('checked', true);
});

$('#image_improvement_modal_container').on('shown.bs.modal', function () {
    $('#current_image').html(`<img src='${$(IMG_OBJ).attr('src')}' class='img-fluid'>`);
    let image_url = $(IMG_OBJ).attr('src');
    if(image_url.slice(0,10) == 'data:image') {
        getImprovedImage(image_url);
    } else {
        if (image_url.slice(0,6) === 'static') {
            image_url = `${window.location.hostname}/${image_url}`;
        }
        // conversion base64
        let base64_image_string = '';
        let img = new Image();
        let image_extension = image_url.split('/').pop().split('.')[1];
        if (image_extension === 'jpg') {
            image_extension = 'jpeg';
        }
        img.src = $(IMG_OBJ).attr('src');
        img.crossOrigin = "anonymous";
        img.onerror = function() {
            $('#improved_image1').removeClass('img_loading_background');
            $('#improved_image2').removeClass('img_loading_background');
            $('#image_improvement_modal_container').modal('toggle');
            alert("External image issue: Please download and upload the image for improvement");
        };
        img.onload = function() {
            let canvas = document.createElement("canvas");
            canvas.width = img.width;
            canvas.height = img.height;
            let ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0);
            base64_image_string = canvas.toDataURL(`image/${image_extension}`, 0.8);
            getImprovedImage(base64_image_string);
        };
    }
});

$('#image_crop_modal_container').on('shown.bs.modal', function () {
    $('#crop_image').html(`<img src='${$(IMG_OBJ).attr('src')}' class='img-fluid'>`);
    let trumbowyg_image = $('#crop_image img')[0];

    trumbowyg_image_cropper = new Cropper(trumbowyg_image, {
        zoomable: false
    });
    trumbowyg_image.addEventListener('ready', function () {
        let cropper_img_data = trumbowyg_image_cropper.getImageData();
        trumbowyg_image_cropper.setCropBoxData(
            {
                'left':0,
                'top':0,
                'width':cropper_img_data.width,
                'height':cropper_img_data.height
            }
        );
    });
});

function saveCropedImage() {
    let  croppedCanvas = trumbowyg_image_cropper.getCroppedCanvas();
    updateImageFilesData(croppedCanvas.toDataURL(), 'image_crop_modal_container');
}

function saveImprovedImage() {
    if ($('#improved_image1').hasClass('selected_image') || $('#improved_image2').hasClass('selected_image')) {
        updateImageFilesData($('.selected_image img').attr('src'), 'image_improvement_modal_container');
    } else {
        alert("Please Select a improved image.")
    }
}

function selectImprovedImage(image_id) {
    if (image_id === 'improved_image1') {
        $('#improved_image1').css('border', '2px solid red');
        $('#improved_image2').css('border', 'none');
        $('#improved_image1').addClass('selected_image');
        $('#improved_image2').removeClass('selected_image');
    }
    if (image_id === 'improved_image2') {
        $('#improved_image2').css('border', '2px solid red');
        $('#improved_image1').css('border', 'none');
        $('#improved_image2').addClass('selected_image');
        $('#improved_image1').removeClass('selected_image');
    }
}

function getImprovedImage(base64_image_string) {
    let url = 'http://192.168.0.147:8002/get_optimized_image';
    let data = {'base64_image' : base64_image_string}
    $.post(url, data).done((response) => {
        if (response) {
            $('#improved_image1').html(`<img src='${response[0]}' class='img-fluid'>`);
            $('#improved_image2').html(`<img src='${response[1]}' class='img-fluid'>`);
        } else {
            alert('Something went wrong.');
        }
    }).fail(() => {
        showErrorSteps();
    }).always(function () {
        $('#improved_image1').removeClass('img_loading_background');
        $('#improved_image2').removeClass('img_loading_background');
    });
}


function showErrorSteps() {
    let html_string = `<style>
                        ol {
                            display:grid; 
                            justify-content: center; 
                            align-items: center;
                            font-size:20px;
                        }
                        p {
                            font-size:20px;
                            margin-top:20px
                        }
                        img {
                            margin-top: 10px;
                        }
                    </style>
                    <h3 style="color: red; text-align:center;margin-top:50px">Please follow below mentioned steps!</h3>
                    <ol>
                        <li>
                            <p>Click the Secured icon.</p>
                            <img src="static/images/secure_icon.png">
                        </li>
                        <li>
                            <p>Click On "Site settings" open in Popup.</p>
                            <img src="static/images/site_setting.png">
                        </li>
                        <li>
                            <p>Change "Insecure content" into Allow.</p>
                            <img src="static/images/insecure_content.png">
                        </li>
                    </ol>`;
    $('body').html(html_string).removeAttr('style');
}

$('#image_improvement_modal_container').on('hidden.bs.modal', function () {
    $('#current_image').html('');
    $('#improved_image1').html('');
    $('#improved_image2').html('');
});

function setDimensionsFor2colOption(obj) {
    let dimension_for_2_col_options = {
        'book_with_2_col': {
            'max_width': 119.718,
        },
        'book_with_3_col': {
            'max_width': 63.7,
        }
    }
    if($(obj).prop('checked')) {
        if ($('#book_type').val()) {
            $('#dimension_width, #dimension_height').parent().hide();
            $('.set_dimension_checkbox').hide();
            $('#aspect_ratio_checkbox_div').hide();
            $('#set_dimension_checkbox').prop('checked', false);
            $('#maintain_aspect_ratio_checkbox').prop('checked', false);
            $('#dimension_width, #dimension_height').val('');
            let aspect_ratio = $(IMG_OBJ).height() / $(IMG_OBJ).width();
            IMG_WIDTH = dimension_for_2_col_options[$('#book_type').val()].max_width;
            IMG_HEIGHT = aspect_ratio * IMG_WIDTH;
        } else {
            $(obj).prop('checked', false);
            alert("Please select book type.");
        }
    } else {
        $('#dimension_width, #dimension_height').parent().show();
        $('.set_dimension_checkbox').show();
        $('#aspect_ratio_checkbox_div').show();
        $('#maintain_aspect_ratio_checkbox').prop('checked', true);
        fillBookTypeImageDimension($('#book_type').val());
    }
}

function maintainTrumbowygImageRatioHeight() {
    if ($('#maintain_aspect_ratio_checkbox').is(':checked')) {
        let target_width = maintainTrumbowygAspectRatioHeight($('#dimension_height').val());
        $('#dimension_width').val(target_width);
    }
}

function maintainTrumbowygImageRatioWidth() {
    if ($('#maintain_aspect_ratio_checkbox').is(':checked')) {
        let target_height = maintainTrumbowygAspectRatioWidth($('#dimension_width').val());
        $('#dimension_height').val(target_height);
    }
}

function maintainTrumbowygImageAspectRatioCheckbox() {
    if ($('#maintain_aspect_ratio_checkbox').is(':checked')) {
        $('#dimension_width').val($(IMG_OBJ).width());
        $('#dimension_height').val($(IMG_OBJ).height());
    }
}

function renderTrumbowygCustomModalsAndImportScript(){
    /* 
    Adding below mentioned modals in the body
        1- Mathml Modal
        2- Latex Modal
        3- Set dimension Modal
        4- Improve Image Quality Modal
        5- Insert Table Modal
        6- Crop Image Modal
        7- Customized Items Modal
    */
    let html = `
        <div id="mathEditorCointainerDiv" class="modal fade docs-example-modal-lg" style="display: none; opacity: unset;">
            <div class="modal-dialog modal-lg modal-dialog-centered">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="exampleModalCenterTitle">Math Equation Editor</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close" onclick="closeMathModel()">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div class="modal-body">
                        <div id="mathEditorCointainer" style="height: 300px;"></div>
                        <button type="button" id="insert_formula" class="btn btn-md btn-primary" onclick="insertIntoEditor(editor.getMathML())">Insert</button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Latex Input Box -->
        <div class="modal fade" id="latex_modal_container" tabindex="-1" style="display: none; opacity: unset;">
            <div class="modal-dialog modal-dialog-centered" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Insert your LaTeX code below</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div class="modal-body">
                        <textarea class="form-control" rows="3"></textarea>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary" onclick="submitLatexInput()">Insert</button>
                    </div>
                    <!-- Stores the ID of the trumbowyg container that triggered it. This will be later used to route text into the correct container -->
                    <div style="display: none;" class="triggerer_trumbowyg_id"></div>
                </div>
            </div>
        </div>

        <!-- Set Dimension Moadl -->
        <div class="modal fade" id="set_dimension_modal_container" tabindex="-1" style="display: none; opacity: unset;">
            <div class="modal-dialog modal-dialog-centered" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Set Image Dimension</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div class="modal-body p-4">
                        <div class="container">
                            <div class="form-group row">
                                <label class="col-form-label col-sm-5"> Book Type: </label>
                                <select id="book_type" class="form-control col-md-7" onchange="fillBookTypeImageDimension(this.value)">
                                    <option value='book_with_2_col'> Web/Mweb/Book with 2 column </option>
                                    <option value='book_with_3_col'> Book with 3 column</option>
                                </select>
                            </div>
                            <div class="form-group row">
                                <label class="col-form-label col-sm-5"> Width: </label>
                                <input type="number" id="dimension_width" oninput="maintainTrumbowygImageRatioWidth()" class="form-control col-md-7" name="width" min='1' class="form-control">
                            </div>
                            <div class="form-group row mb-1">
                                <label class="col-form-label col-sm-5"> Height: </label>
                                <input type="number" id="dimension_height" oninput="maintainTrumbowygImageRatioHeight()" class="form-control col-md-7" name="height" min='1' class="form-control">
                            </div>
                            <div class="form-group row" id="aspect_ratio_checkbox_div" style="margin-bottom: 0px;">
                                <div class="col-sm-5"></div>
                                <input id="maintain_aspect_ratio_checkbox" onchange="maintainTrumbowygImageAspectRatioCheckbox()" type="checkbox" name="maintain_aspect_ratio_checkbox" checked>
                                <label for="maintain_aspect_ratio_checkbox" class="col-form-label col-sm-6 py-0" style="padding-left: 3px;">Maintain Aspect Ratio</label>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary" onclick="setBookTypeImageDimension()">Set Dimension</button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Improve Image Quality Modal -->
        <div class="modal fade" id="image_improvement_modal_container" tabindex="-1" style="display: none; opacity: unset; width:100%;">
            <div class="modal-dialog modal-dialog-centered modal-lg" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Improve Image Quality</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div class="modal-body" style="padding-top: 0.5rem">
                        <div class="container-fluid">
                            <div class="row">
                                <div class="col-md-6">
                                    <div class="text-center font-weight-bold mb-1"> Current Image </div>
                                </div>
                                <div class="col-md-6">
                                <div class="text-center font-weight-bold mb-1"> Improved Image </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-md-6" style="min-height:350px; display:flex; flex-direction: column; align-items: center; border: 1px solid grey; justify-content: center;">
                                    <div id="current_image" class="text-center mt-1">
                                    </div>
                                </div>
                                <div class="col-md-6" style="min-height:350px; flex-direction: column; align-items: center; border: 1px solid grey; justify-content: center;">
                                    <div class="row justify-content-center">
                                        <div id="improved_image1" onclick="selectImprovedImage('improved_image1')" class="text-center mt-1 img_loading_background"></div>
                                    </div>
                                    <hr>
                                    <div class="row justify-content-center">
                                        <div id="improved_image2" onclick="selectImprovedImage('improved_image2')" class="text-center mt-1 img_loading_background"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer mt-2">
                        <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary" onclick="saveImprovedImage()">Save Improved Image</button>
                    </div>
                </div>
            </div>
        </div>

        <!--Insert Table Modal -->
        <style>
            .eg_it tr td {
                border : dotted 1px lightgray;
            }
        </style>
        <div class="modal fade" id="insert_table_modal_container" tabindex="-1" style="display: none; opacity: unset; width:100%;">
            <div class="modal-dialog modal-dialog-centered" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Insert Table</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <form onsubmit="insertTableInEditor(event)" id="table_data_form">
                        <div class="modal-body">
                            <div class="container-fluid">
                                <div class="row form-group">
                                    <div class="col-md-4">
                                        Row<span style="color:red;">*</span>:
                                    </div>
                                    <div class="col-md-8">
                                        <input type="number" id="table_row_input" class="form-control" min='1' max='50' oninput="tablePreview()" onkeydown="if(event.key==='.'){event.preventDefault();}" required>
                                    </div>
                                </div>
                                <div class="row form-group">
                                    <div class="col-md-4">
                                        Column<span style="color:red;">*</span>:
                                    </div>
                                    <div class="col-md-8">
                                        <input type="number" id="table_col_input" class="form-control" min='1' max='50' oninput="tablePreview()" onkeydown="if(event.key==='.'){event.preventDefault();}" required>
                                    </div>
                                </div>
                                <div class="row form-group">
                                    <div class="col-md-4">
                                        Width (px):
                                    </div>
                                    <div class="col-md-8">
                                        <input type="number" id="table_width_input" class="form-control" min='1' max='500' oninput="tablePreview()" onkeydown="if(event.key==='.'){event.preventDefault();}">
                                    </div>
                                </div>
                                <div class="row form-group">
                                    <div class="col-md-4">
                                        Cell Padding (px):
                                    </div>
                                    <div class="col-md-8">
                                        <input type="number" id="table_cell_padding_input" value="5" class="form-control" min='0' max='10' oninput="tablePreview()" onkeydown="if(event.key==='.'){event.preventDefault();}">
                                    </div>
                                </div>
                                <div class="row form-group">
                                    <div class="col-md-4">
                                        Text Alignment:
                                    </div>
                                    <div class="col-md-8">
                                        <select id="table_text_align_input" class="form-control" onchange="tablePreview()">
                                            <option value="left">Left</option>
                                            <option value="right">Right</option>
                                            <option value="center" selected>Center</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="row form-group">
                                    <div class="col-md-4">
                                        Border:
                                    </div>
                                    <div class="col-md-8">
                                        <label class="switch-sm switch-label switch-pill switch-primary  mb-0">
                                            <input  type="checkbox" checked class="switch-input" id="table_border_input" onchange="tablePreview()" onkeydown="if(event.key==='.'){event.preventDefault();}">
                                            <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                                        </label>
                                    </div>
                                </div>
                                <div class="row form-group" style="margin-bottom:0px;">
                                    <div class="col-md-4">
                                        First Row Color:
                                    </div>
                                    <div class="col-md-8">
                                        <label class="switch-sm switch-label switch-pill switch-primary">
                                            <input  type="checkbox" class="switch-input" id="table_row_bg_color_input" onchange="tablePreview()" onkeydown="if(event.key==='.'){event.preventDefault();}">
                                            <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                                        </label>
                                        <input type="color" value="#D0D0D0" id="table_row_bg_color_picker_input" style="float: inline-end; display:none;" oninput="tablePreview()">
                                        <div id="user_message" class="small text-muted" style="display:none;">Choose background color of first row.</div>
                                    </div>
                                </div>
                                <div style="display: none;" class="triggerer_trumbowyg_id"></div>
                            </div>
                            <div class="preview_table text-center mt-1" style="overflow:auto; display:none !important; align-items:center; flex-direction: column;">
                                <h6 class="diaplay:block;">Table Preview</h6>
                                <div id="display_table"></div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancel</button>
                            <button type="submit" class="btn btn-primary">Insert</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <!-- Crop Image Modal -->
        <div class="modal fade" id="image_crop_modal_container" tabindex="-1" style="display: none; opacity: unset; width:100%;">
            <div class="modal-dialog modal-dialog-centered modal-lg" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Crop Image</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div class="modal-body" style="padding-top: 0.5rem">
                        <div class="container-fluid">
                            <div class="row">
                                <div class="col-md-12" style="min-height:350px; display:flex; flex-direction: column; align-items: center; justify-content: center;">
                                    <div id="crop_image" class="text-center mt-1">
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer mt-2">
                        <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary" onclick="saveCropedImage()">Save Cropped Image</button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Customized Items -->
        <div class="modal fade" id="customItem_modal_container" tabindex="-1" style="display: none; opacity: unset; padding-top: 200px;">
            <div class="modal-dialog modal-dialog-centered" role="document">
                <div class="modal-content" style="padding-left:15px">
                    <div class="modal-header">
                        <h5 class="modal-title">Insert Customized Article Data</h5>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                    <div style="position: relative; display: flex; flex-direction: column">
                        <div>
                            <div class="title">Heading</div>
                            <textarea id="heading" class="form-control empty-input" rows="2"></textarea>
                        </div>
                        <div>
                            <div class="title">Content</div>
                            <textarea id="content" class="form-control empty-input" rows="2"><span><div style="background-image: linear-gradient(270deg,#18EAFA,#00C9FF,#00A2FF,#0071FF,#4D0AF4);  width: 95%; color: white; padding: 3px 3px 3px 13px; margin-top: 15px; border-radius: 4px">Content</div></span></textarea>
                        </div>
                        <div>
                            <div class="title">Article Tables</div>
                            <div style="display:flex;">
                                Row: <input class="empty-input" id="table_row" type="number" min="0">
                                Column: <input class="empty-input" id="table_column" type="number" min="0">
                                <input type="button" value="Create Table" onclick="generateTableHtml()">
                            </div>
                            <div class="article_table" contenteditable="true" style="padding-top:5px; display:none;" align=center></div>
                        </div>
                        <div>
                            <div class="title">Simple Tables</div>
                            <div style="display:flex;">
                                Row: <input class="col-md-2 empty-input" id="simple_table_row" type="number" min="0" style="margin-right: 20px;">
                                Column: <input class="col-md-2 empty-input" id="simple_table_column" type="number" min="0" width="5px" style="margin-right: 20px;">
                                Without Border: <input type="checkbox" id="border_enable" name="border_enable">
                                <input type="button" value="Create Table" style="margin-left: 30px;" onclick="generateSimpleTableHtml()">
                            </div>
                            <div class="simple_table" contenteditable="true" style="padding-top:5px; display:none;" align="center"></div>
                        </div>
                        <div>
                            <div class="title">Options Tables</div>
                            <div style="display:flex;">
                                Total option inputs: <input class="empty-input" id="option_number" type="number" min="1" max="26" >&nbsp
                                <input id="option_number" type="button" value="Insert Table" style="margin-left: 270px;" onclick="generateOptionsHtml()">
                            </div>
                            <div class="option_table" contenteditable="true" style="padding-top:5px; display:none;" align="center"></div>
                        </div>
                        <div>
                            <div class="title">Add Hint</div>
                            <textarea id="hint" class="form-control empty-input" rows="2">
                            </textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary" onclick="submitCustomizedItemInput()">Insert</button>
                    </div>
                    <!-- Stores the ID of the trumbowyg container that triggered it. This will be later used to route text into the correct container -->
                    <div style="display: none;" class="triggerer_trumbowyg_id"></div>
                </div>
            </div>
        </div>`;
    $('body').append(html);

    // Adding script and style for image upload plugin.
    let style = `
        <style>
            .trumbowyg-modal-box label input {
                line-height: 16px;
                padding: 2px 7px;
            }
        </style>`;
    $('head').append(style);

    $('body').append(`<script src="${location.origin}/static/js/wl_admin/custom_node_modules/trumbowyg.base64.js"></script>`);
 
    editor = com.wiris.jsEditor.JsEditor.newInstance({
        'language': 'en'
    });
    editor.insertInto(document.getElementById('mathEditorCointainer'));
}

function generateOptionsHtml(){
    if(($('#option_number').val() <= 26)){
        $(".option_table").html("").show();
        let option_number = parseInt($("#option_number").val());
        if(option_number){
            let table_html = "";
            let table_column_html = "";
            let option_alphabet_num = 0;
            for (let i = 0; i < option_number/2; i++){
                let table_row_html = "";
                for (let j = 0; j < 2; j++){
                    let option_alphabet_number = '';
                    if (option_alphabet_num < option_number){
                        option_alphabet_number = `(${String.fromCharCode(65 + option_alphabet_num)}.)`
                        option_alphabet_num += 1;
                    }
                    let disable_td = '';
                    if(!option_alphabet_number) {
                        disable_td = 'contenteditable="false"'
                    }
                    table_row_html += `<td class="option-table" style="min-width:230px; text-align:left; padding:2px;" ${disable_td}><b>${option_alphabet_number}</b>&nbsp;</td>`;
                }
                table_column_html += `<tr> ${table_row_html} </tr>`;
            }
            table_html += `<table class="doted_tab" eg_article_item="eg_option_table"><tbody> ${table_column_html} </tbody></table>`;
            $(".option_table").html(table_html);
        }
    }
    else{
        alert("Total option should be less than 27!!");
    }
}

function generateSimpleTableHtml() {
    $(".simple_table").html("").show();
    let table_row = parseInt($("#simple_table_row").val());
    let table_column = parseInt($("#simple_table_column").val());
    let border_check = $("#border_enable").prop("checked") ? '' : 'border=1';
    let border = border_check ? 'border=1' : 'class="doted_tab"';
    if(table_row && table_column){
        let table_html = "";
        let table_column_html = "";
        let min_width = 450 / table_column;
        for (let i = 0; i < table_row; i++){
            let table_row_html = "";
            for (let j = 0; j < table_column; j++){
                table_row_html += `<td style="min-width:${min_width}px; height:20px; text-align:center; padding:2px"></td>`;
            }
            table_column_html += `<tr> ${table_row_html} </tr>`;
        }
        table_html += `<table ${border} eg_article_item="eg_normal_table"><tbody> ${table_column_html} </tbody></table>`;
        $(".simple_table").html(table_html);
    }
}

function generateTableHtml() {
    $(".article_table").html("").show();
    let table_row = parseInt($("#table_row").val());
    let table_column = parseInt($("#table_column").val());
    if(table_row && table_column){
        let table_html = "";
        let table_column_html = "";
        let min_width = 450 / table_column;
        for (let i = 0; i < table_row; i++){
            let table_row_html = "";
            for (let j = 0; j < table_column; j++){
                if (i == 0){
                    table_row_html += `<th style="min-width:${min_width}px; text-align:center; height:20px; background-color:#e8e3e3; padding:2px"></th>`;
                } else{
                    table_row_html += `<td style="min-width:${min_width}px; text-align:center; height:20px; padding:2px"></td>`;
                }
            }
            table_column_html += `<tr> ${table_row_html} </tr>`;
        }
        table_html += `<table border=1 eg_article_item="eg_article_table"><tbody> ${table_column_html} </tbody></table>`;
        $(".article_table").html(table_html);
    } else{
        return;
    }
}

function tablePreview() {
    // Here we are hiding preview table and removing class if we do not have row and col value.
    $('.preview_table').removeClass('p-2').hide();
    if ($('#table_row_bg_color_input').prop('checked')) {
        $('#table_row_bg_color_picker_input, #user_message').show();
    } else {
        $('#table_row_bg_color_picker_input, #user_message').hide();
    }
    // Showing table preview 
    if($("#table_row_input").val() && $("#table_col_input").val()) {
        $('.preview_table').css('display', 'flex').addClass('p-2');
        $('#display_table').html(generateTable());
    }
}

function generateTable() {
    let table_row = $("#table_row_input").val();
    let table_column = $("#table_col_input").val();
    let border = $("#table_border_input").prop('checked') ? 'solid black 1px' : '';
    let table_html = "";
    let input_color_picker = $('#table_row_bg_color_picker_input').val();
    if(table_row && table_column){
        let table_column_html = "";
        for (let i = 0; i < table_row; i++){
            let table_row_html = "";
            for (let j = 0; j < table_column; j++){
                table_row_html += `<td style="padding:${$('#table_cell_padding_input').val()}px;border:${border};text-align: ${$('#table_text_align_input').val()};">&nbsp;</td>`;
            }
            table_column_html += `<tr style="border:${border}; background-color:${$('#table_row_bg_color_input').prop('checked') && i == 0 ? input_color_picker : ''};"> ${table_row_html} </tr>`;
        }
        table_html += `<table class="eg_it" style="width:${$("#table_width_input").val()}px; border:${border}">${table_column_html}</table>`;
    }
    return table_html;
}

function insertTableInEditor(event) {
    event.preventDefault();
    let table_html = generateTable();
    let triggerer_trumbowyg_id = $('#insert_table_modal_container .triggerer_trumbowyg_id').html();
    let current_html = $(triggerer_trumbowyg_id).trumbowyg('html');
    $(triggerer_trumbowyg_id).trumbowyg('html', current_html + table_html);
    $('#insert_table_modal_container').modal('toggle');
}

$('#insert_table_modal_container').on('hidden.bs.modal', function () {
    $(`#table_data_form`).trigger('reset');
    tablePreview();
});

function makeToolbarStickyAtTop() {
    let style = `
        <style>
            .trumbowyg_sticky_button_pane {
                position: fixed;
                top: 55px;
                z-index: 1100;
            }
        </style>`;
    $('head').append(style);

    $(window).on('scroll', () => {
        $('.trumbowyg-box').each((_, el) => {
            // If the scrolltop is greater than editors top and less than editors bottom and fullscreen is not opened.
            if ($(el).offset().top < $(window).scrollTop() + $('.app-header').height() && $(el).offset().top + el.clientHeight > $(window).scrollTop() + $('.app-header').height() + $(el).find('.trumbowyg-button-pane').height() && !$(el).hasClass("trumbowyg-fullscreen")) {
                $(el).find('.trumbowyg-button-pane').addClass('trumbowyg_sticky_button_pane').css('width', el.clientWidth);
                $(el).find('.trumbowyg-editor').css('margin-top', `${$(el).find('.trumbowyg-button-pane').height()}px`);
            } else {
                $(el).find('.trumbowyg-button-pane').removeClass('trumbowyg_sticky_button_pane').css('width', '');
                $(el).find('.trumbowyg-editor').css('margin-top', '');
            } 
        });
    });
}
