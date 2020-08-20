// Slide toggle for explanation function

//window.onload = init_trumbowyg();

function init_trumbowyg(t_elements) {
    initializeTrumbowygCleanPastePlugin();
    // initialize trumbowyg elements
    $.each(t_elements, function(_, elem_id) {
        $(elem_id).trumbowyg(createOption(elem_id));
        $(elem_id).parent().parent().parent().fadeIn(1000);
    });
}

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

function createOption(id) {
    return {
        btns: [
            ['strong', 'em', 'underline', '|'],
            ['superscript', 'subscript'],
            ['unorderedList', 'orderedList'],
            ['align'],
            ['symbols'],
            ['removeformat'],
            ['mathml'],
            ['latexInput']
        ],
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
            since: getBtn(id, '&#8757;')
        },
        autogrow: false,
        semantic: {
            // trumbowyg replaces <div> tag by <p> tag for semantic purpose but sometimes it is important to use div as a block level element
            // because <p> tag cannot include anyother block level element. For e.g. <table> cannot be nested inside a <p> tag as both are block level element
            // hence we are changing semantic of trumbowyg for div tag. Now trumbowyg will not replace <div> by <p> tag, as mentioned here 
            // https://alex-d.github.io/Trumbowyg/documentation/#semantic
            'div': 'div'  // Editor does nothing on div tags now
        }
    };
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

function initializeTrumbowygCleanPastePlugin() {
    // trumbowyg plugin to clean html on paste event and make table responsive.
    $.extend(true, $.trumbowyg, {
        plugins: {
            cleanPaste: {
                init: function (trumbowyg) {
                    trumbowyg.pasteHandlers.push(function () {
                        setTimeout(function () {
                            try {
                                trumbowyg.$ed.html(cleanHtmlAndMakeTableResponsive(trumbowyg.$ed.html()));
                            } catch (c) {
                            }
                        }, 0);
                    });
                }
            }
        }
    });
}