/*
Html 'required' attribute does not work in tinymce. In order to make it functional add 'showtextarea' class in textarea which overrides inline css which is 
applied by tinymce. Since required won't work if element is hidden hence to make it functional override 'display: none' style and 
add 'opacity: 0; height: 0px'. This will show textarea in apparent way.
.showtextarea {
    height: 0px!important;
    min-height: 0!important;
    padding: 0!important;
    opacity: 0!important;
    display: block!important;
}
*/
function initializeTinyMCE(id, plugins="") {
    let exam_info_dailog = {
        title: 'Exam Details',
        body: {
            type: 'panel',
            items: [
              {
                type: 'input',
                name: 'date',
                label: 'Registration Date'
              },
              {
                type: 'input',
                name: 'salary',
                label: 'Salary'
              },
              {
                type: 'input',
                name: 'vacancies',
                label: 'Vacancies'
              },
              {
                type: 'input',
                name: 'eligibility',
                label: 'Eligibility'
              },
              {
                type: 'input',
                name: 'notification',
                label: 'Official Notification'
              },
              {
                type: 'input',
                name: 'paper',
                label: 'Previous Year Paper'
              },
              {
                type: 'input',
                name: 'admitCard',
                label: 'Admit Card'
              },
              {
                type: 'input',
                name: 'syllabus',
                label: 'Syllabus Exam Pattern'
              },
              {
                type: 'input',
                name: 'apply',
                label: 'Apply Online'
              },
            ]
          },
        
        buttons: [ // A list of footer buttons
            {
              type: 'submit',
              text: 'Submit'
            },
          ],
          onSubmit: function (api) {
            let data = api.getData();
            html = `<div style="position: relative; display: flex; flex-direction: column">
                        <div>
                            <div style="background-image: linear-gradient(270deg,#18EAFA,#00C9FF,#00A2FF,#0071FF,#4D0AF4); width: 95%; color: white; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">Registration Date</div>
                            <div style="background-image: linear-gradient(270deg,rgba(24,234,250,.1) 139%,rgba(77,10,244,.1) 0);  width: 95%; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">${data.date}</div>
                        </div>
                        <div>
                            <div style="background-image: linear-gradient(270deg,#18EAFA,#00C9FF,#00A2FF,#0071FF,#4D0AF4);  width: 95%; color: white; padding: 3px 3px 3px 13px; margin-top: 15px; border-radius: 4px">Salary</div>
                            <div  style="background-image: linear-gradient(270deg,rgba(24,234,250,.1) 139%,rgba(77,10,244,.1) 0); width: 95%; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">${data.salary}</div>
                        </div>
                        <div>
                            <div style="background-image: linear-gradient(270deg,#18EAFA,#00C9FF,#00A2FF,#0071FF,#4D0AF4); width: 95%; color: white; padding: 3px 3px 3px 13px; margin-top: 15px; border-radius: 4px">Vacancies</div>
                            <div  style="background-image: linear-gradient(270deg,rgba(24,234,250,.1) 139%,rgba(77,10,244,.1) 0); width: 95%; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">${data.vacancies}</div>
                        </div>
                        <div>
                            <div style="background-image: linear-gradient(270deg,#18EAFA,#00C9FF,#00A2FF,#0071FF,#4D0AF4); width: 95%; color: white; padding: 3px 3px 3px 13px; margin-top: 15px; border-radius: 4px">Eligibility</div>
                            <div style="background-image: linear-gradient(270deg,rgba(24,234,250,.1) 139%,rgba(77,10,244,.1) 0); width: 95%; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">${data.eligibility}</div>
                        </div>
                        <div>
                            <div style="background-image: linear-gradient(270deg,#FF7373,#F03F7C,#D20091,#9B00AC,#0018C6); width: 95%; color: white; padding: 3px 3px 3px 13px; margin-top: 15px; border-radius: 4px">Official Notificarion</div>
                            <div style="background-image: linear-gradient(270deg,rgba(24,234,250,.1) 139%, rgba(77,10,244,.1) 0); width: 95%; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">
                                <a href='${data.notification}' style="color: #0ad0f4; text-decoration: none;">
                                    Download PDF
                                </a> 
                            </div>
                        </div>
                        <div>
                            <div style="background-color: rgba(255,114,79,.1); width: 95%; padding: 3px 3px 3px 13px; margin-top: 15px; border-radius: 4px">
                                <a href='${data.paper}' style="color: #e4431b; text-decoration: none;">
                                    Previous Year Paper
                                </a> 
                            </div>
                            <div style="background-color: rgba(255,114,79,.1); width: 95%; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">
                                <a href='${data.admitCard}' style="color: #e4431b; text-decoration: none;">
                                    Admit Card
                                </a> 
                            </div>
                            <div style="background-color: rgba(255,114,79,.1); width: 95%; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">
                                <a href='${data.syllabus}' style="color: #e4431b; text-decoration: none;">
                                    Syllabus Exam Pattern
                                </a> 
                            </div>
                            <div style="background-color: rgba(255,114,79,.1); width: 95%; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">
                                <a href='${data.apply}' style="color: #e4431b; text-decoration: none;">
                                    Apply Online
                                </a> 
                            </div>
                        </div>
                    </div>`
            tinymce.activeEditor.execCommand('mceInsertContent', false, html);
            api.close()
          },
        width: 700,
        height: 600
      };
        
    tinymce.init({
        selector: `#${id}`,
        plugins: 'table advlist lists paste charmap link textcolor' + plugins,
        toolbar: 'bold italic underline strikethrough fontsizeselect forecolor | superscript subscript | numlist bullist | alignleft aligncenter alignright alignjustify | charmap | table | link | examDetails',
        menubar: false,
        statusbar: false,
        branding: false,
        resize: false,
        paste_enable_default_filters: false,
        entity_encoding: 'raw', 
        height: 400,
        fontsize_formats: "8pt 10pt 12pt 14pt 18pt 24pt 36pt",
        
        setup: function (editor) {
            editor.on('change keyup', function () {
                editor.save();
                $(editor.getElement()).trigger('change');
            });

        editor.ui.registry.addButton('examDetails', {
                icon: 'non-breaking',
                onAction: function (_) {
                    tinymce.activeEditor.windowManager.open(exam_info_dailog)
                }
              });
        },
        paste_preprocess: function(plugin, e) {
            e.content = cleanHtmlAndMakeTableResponsive(e.content);
        },
        init_instance_callback: function (editor) {
            $(`#${id}`).addClass('showtextarea');            // Add showtextarea class after initialization in order to remove flashing effect from the editor
        }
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
    html = html.replace(/<([\s\S]+?)style=["'][\s\S]*?["']([\s\S]*?)>/g, '<$1$2>');

    /* STEP 2 - Make table responsive */
    // Remove div wrapper with 'table-responsive' class from table tag if present because in the next step we are anyway wrapping it with 'table-responsive'.
    // So for it to generalize in cases when already present, we are removing by default.
    html = html.replace(/<div class="table-responsive"\s*>\s*<table([\s\S]*?)>([\s\S]*?)<\/table>\s*<\/div>/g, '<table$1>$2</table>');
    // Make table responsive by adding 'table-responsive' class in parent <div> tag.
    // <div> wrapper with 'table-responsive' class is used to wrap table as bootstrap v3 is used in the file where table will be injected
    html = html.replace(/<table([\s\S]*?)>([\s\S]*?)<\/table>/g, '<div class="table-responsive"><table$1>$2</table></div>');
    return html;
}