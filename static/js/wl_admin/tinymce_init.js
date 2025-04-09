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
function initializeTinyMCE(id, plugins="", overview_temp_tool=false) {
    let exam_info_dailog = {
        title: 'Add Overview Details',
        label: 'dsgfhskg;d',
        body: {
            type: 'panel',
            items: [
				{
					type: 'button',
					text: 'Empty fields will not be added'
				},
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
				}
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
            let template_key_title_map = {'date': "Registration Date", 'salary': "salary", 'vacancies': "Vacancies", 'eligibility': "Eligibility"}
            let elements_html = [];
            for(let key in template_key_title_map) {
              	if (data[key] !== null && data[key] !== '') {
					elements_html.push(`
						<div>
							<div style="background-image: linear-gradient(270deg,#18EAFA,#00C9FF,#00A2FF,#0071FF,#4D0AF4); color: white; padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">${template_key_title_map[key]}</div>
							<div style="background-image: linear-gradient(270deg,rgba(24,234,250,.1) 139%,rgba(77,10,244,.1) 0);  padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">${data[key]}</div>
						</div>
					`);
              	}
            }
            
            if (data.notification !== null && data.notification !== '') {
              	elements_html.push(`
					<div>
						<div style="background-image: linear-gradient(270deg,#FF7373,#F03F7C,#D20091,#9B00AC,#0018C6); color: white; padding: 3px 3px 3px 13px; margin-top: 15px; border-radius: 4px">Official Notificarion</div>
						<div style="background-image: linear-gradient(270deg,rgba(24,234,250,.1) 139%, rgba(77,10,244,.1) 0); padding: 3px 3px 3px 13px; margin-top: 5px; border-radius: 4px">
							<a href='${data.notification}' style="color: #0ad0f4; text-decoration: none;">
								Download PDF
							</a> 
						</div>
					</div>
				`);
            }
			let column_divider_value = elements_html.length;
			if (column_divider_value) {
				let html_with_columns = '';
				let next_col_html = '';
				if (column_divider_value > 2) {
					column_divider_value = Math.ceil((elements_html.length)/2)
					next_col_html = `
						<div class="col-sm-12 col-lg-6">
							${elements_html.slice(column_divider_value).join('')}
						</div>`;
				}
				html_with_columns = `
					<div class="col-sm-12 col-lg-8 overview_card">
						<div class="overview_title_div"></div>
						<div class="col-sm-12 col-lg-6">
							${elements_html.slice(0, column_divider_value).join('')}
						</div>
						${next_col_html}
					</div>`;

				// Final html
				html = `
					<p></p>
					<div class="container-fluid overview_template">
						<div class="row">
							${html_with_columns}
							<div class="col-sm-12 col-lg-4 latest_updates_card">
								<div class="update_title_div"></div>
								<div class="col-sm-12 col-lg-12"></div>
							</div>
						</div>
					</div>
					<p></p>`
			}
            tinymce.activeEditor.execCommand('mceInsertContent', false, html);
            api.close()
          },
        width: 700,
        height: 600
      };
        
    tinymce.init({
        selector: `#${id}`,
        directionality: getCookie('lang') === '15' ? 'rtl' : 'ltr',
        plugins: 'table advlist lists paste charmap link textcolor' + plugins,
        toolbar: 'bold italic underline strikethrough formatselect fontsizeselect forecolor | superscript subscript | numlist bullist | alignleft aligncenter alignright alignjustify | charmap | table | link | examDetails',
        menubar: false,
        statusbar: false,
        branding: false,
        resize: false,
        paste_enable_default_filters: false,
        entity_encoding: 'raw', 
        height: 400,
        fontsize_formats: "8pt 10pt 12pt 14pt 16pt 18pt 20pt 24pt 36pt",
        rel_list: [
          { title: 'Follow', value: 'follow' },
          { title: 'No Follow', value: 'nofollow' }
        ],
        setup: function (editor) {
            editor.on('change keyup', function () {
                editor.save();
                $(editor.getElement()).trigger('change');
            });
          
            if (overview_temp_tool == true) {
              editor.ui.registry.addButton('examDetails', {
                    icon: 'non-breaking',
                    onAction: function (_) {
                        tinymce.activeEditor.windowManager.open(exam_info_dailog)
                    }
                  });
                }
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