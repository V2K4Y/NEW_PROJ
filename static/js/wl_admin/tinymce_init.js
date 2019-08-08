function initializeTinyMCE(id) {
    tinymce.init({
        selector: `#${id}`,
        plugins: 'table advlist lists paste charmap',
        toolbar: 'bold italic underline strikethrough | superscript subscript | numlist bullist | alignleft aligncenter alignright alignjustify | charmap | table',
        menubar: false,
        statusbar: false,
        branding: false,
        resize: false,
        paste_enable_default_filters: false,
        entity_encoding: 'raw', 
        height: 400,
        setup: function (editor) {
            editor.on('change keyup', function () {
                editor.save();
                $(editor.getElement()).trigger('change');
            });
        },
        paste_preprocess: function(plugin, e) {
            e.content = cleanHtmlAndMakeTableResponsive(e.content);
        },
    });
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