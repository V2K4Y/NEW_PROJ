"use strict";
function init() {
    getAppThemeColor();
    getPalletteColorCodes('default_theme');
    $('[data-toggle="tooltip"]').tooltip();
    $('#customize_homepage').parent().parent().parent().parent().parent().addClass('open');
    $(`#render_app_customization_page`).addClass('active');
}

window.onload = init();

function resetAppThemeColor() {
    getPalletteColorCodes('default_theme');
    sendAppThemeColors();
}

function getAppThemeColor() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=app_theme_color";
    $.get(url, function (response) {
        if (response.result.data) {
            if ('ft_allow_app_theme_customisation' in response.result.data) {
                $('#app_customisation_main_container').show();
                $('#customize_app_theme_color').show();
                if ('ft_app_theme_color_codes' in response.result.data) {
                    let app_theme_data = JSON.parse(response.result.data.ft_app_theme_color_codes);
                    if ('color_pallete' in app_theme_data && app_theme_data.color_pallete !== 'custom_theme') {
                        getPalletteColorCodes(app_theme_data.color_pallete);
                    } else {
                        $('#icon_background_color').val(app_theme_data.icon_background_color);
                        $('#btn_background_color').val(app_theme_data.app_btn_background_color);
                        $('#btn_text_background_color').val(app_theme_data.btn_text_color);
                        $('#heading_text_background_color').val(app_theme_data.heading_text_color);
                        $('#description_text_background_color').val(app_theme_data.description_text_color);
                        $('#drawer_menu_background_color').val(app_theme_data.drawer_menu_color);
                        $('#drawer_menu_text_background_color').val(app_theme_data.drawer_menu_text_color);
                        getPalletteColorCodes('custom_theme');
                    }
                }
            } else {
                $('#app_customisation_main_container').remove();
                $('#customize_app_theme_color').remove();
            }
        }
    });
}

function getPalletteColorCodes(pallete_name) {
    let color_codes_and_image_properties = {
        "water_foam" : {
            'color_codes' : {
                'icon_background_color' : '#FB5A00',
                'btn_background_color' : '#219EBC',
                'btn_text_background_color' : '#FFFFFF',
                'heading_text_background_color' : '#045B70',
                'description_text_background_color': '#65777B',
                'drawer_menu_background_color' : '#023047',
                'drawer_menu_text_background_color' : '#D4F1F4'
            },
            'image_properties' : {
                'background-position': '-550px 0px'
            }
        },
        "green_blaze" : {
            'color_codes' : {
                'icon_background_color' : '#BA1A1A',
                'btn_background_color' : '#083434',
                'btn_text_background_color' : '#C8F6F6',
                'heading_text_background_color' : '#386A1F',
                'description_text_background_color': '#55624C',
                'drawer_menu_background_color' : '#142E03',
                'drawer_menu_text_background_color' : '#CCDEC0'
            },
            'image_properties' : {
                'background-position': '-1108px 0px'
            }
        },
        "autumn_eve" : {
            'color_codes' : {
                'icon_background_color' : '#FF480E',
                'btn_background_color' : '#FFA800',
                'btn_text_background_color' : '#210C00',
                'heading_text_background_color' : '#5C3801',
                'description_text_background_color': '#7A6E42',
                'drawer_menu_background_color' : '#61521C',
                'drawer_menu_text_background_color' : '#D8D9A8'
            },
            'image_properties' : {
                'background-position': '-1664.8px -1px'
            }
        },
        "sunset" : {
            'color_codes' : {
                'icon_background_color' : '#C7C7C7',
                'btn_background_color' : '#FFCC17',
                'btn_text_background_color' : '#1F1F1F',
                'heading_text_background_color' : '#F94B00',
                'description_text_background_color': '#282828',
                'drawer_menu_background_color' : '#E83800',
                'drawer_menu_text_background_color' : '#FFFFFF'
            },
            'image_properties' : {
                'background-position': '-2223.5px -1px'
            }
        },
        "berry_blues" : {
            'color_codes' : {
                'icon_background_color' : '#FF0600',
                'btn_background_color' : '#780AD1',
                'btn_text_background_color' : '#FFFFFF',
                'heading_text_background_color' : '#C50053',
                'description_text_background_color': '#85100D',
                'drawer_menu_background_color' : '#360037',
                'drawer_menu_text_background_color' : '#F2ACD6'
            },
            'image_properties' : {
                'background-position': '-2780px -1px'
            }
        },
        "crack_of_dawn" : {
            'color_codes' : {
                'icon_background_color' : '#B91941',
                'btn_background_color' : '#FF7D2D',
                'btn_text_background_color' : '#0F0F0F',
                'heading_text_background_color' : '#006469',
                'description_text_background_color': '#5A4B50',
                'drawer_menu_background_color' : '#1A2431',
                'drawer_menu_text_background_color' : '#F6FFE3'
            },
            'image_properties' : {
                'background-position': '-3338px -1px'
            }
        },
        "wild_orchid" : {
            'color_codes' : {
                'icon_background_color' : '#FB8C23',
                'btn_background_color' : '#104C5C',
                'btn_text_background_color' : '#FFFFFF',
                'heading_text_background_color' : '#9A021F',
                'description_text_background_color': '#595959',
                'drawer_menu_background_color' : '#5F0F40',
                'drawer_menu_text_background_color' : '#F2F2F2'
            },
            'image_properties' : {
                'background-position': '-3895px 0px'
            }
        },
        "under_the_ferns" : {
            'color_codes' : {
                'icon_background_color' : '#269A3F',
                'btn_background_color' : '#7EA310',
                'btn_text_background_color' : '#FFFFFF',
                'heading_text_background_color' : '#127E00',
                'description_text_background_color': '#2D312D',
                'drawer_menu_background_color' : '#355700',
                'drawer_menu_text_background_color' : '#F2F2F2'
            },
            'image_properties' : {
                'background-position': '-4453px 0px'
            }
        },
        "default_theme" : {
            'color_codes' : {
                'icon_background_color' : '#000000',
                'btn_background_color' : '#45c35f',
                'btn_text_background_color' : '#FFFFFF',
                'heading_text_background_color' : '#000000',
                'description_text_background_color': '#757575',
                'drawer_menu_background_color' : '#b5251f',
                'drawer_menu_text_background_color' : '#FFFFFF'
            },
            'image_properties' : {
                'background-position': '8px -1px'
            }
        },
        "custom_theme" : {
            'color_codes' : {},
            'image_properties': {
                'background-position': '-5010px 0px'
            }
        }
    }

    let image_prop = {
        'width': '560px',
        'height': '670px',
        'margin-left': '30px',
        'margin-top':'0px',
        'background-position': color_codes_and_image_properties[pallete_name].image_properties['background-position']
    }
    $('#info_btn').hide();
    if (pallete_name !== 'custom_theme') {
        $.each(color_codes_and_image_properties[pallete_name].color_codes, function(key, value) {
            $(`#${key}`).val(value);
        });
    } else {
        image_prop['width'] = '587px';
        image_prop['margin-top'] = '-35px';
        $('#info_btn').show();
    }
    
    $('.app_theme_images').css(image_prop);
    $('#app_theme_image').attr('src', `/static/images/app_theme_customisation.png`);
    $('#color_pallete').val(pallete_name);
    
}

function resetCollorPalleteOption() {
    if ($('#color_pallete').val() !== 'custom_theme') {
        $('#color_pallete').val('custom_theme');
        $('#info_btn').show();
        $('.app_theme_images').attr('src', '/static/images/custom_theme.png');
        getPalletteColorCodes('custom_theme')
    }
}

function sendAppThemeColors() {
    $('#submit_app_theme_color, #reset_app_theme_color').prop('disabled', true);
    let formData = new FormData($(`#form_5`)[0]);
    let data = {'app_theme_color_codes' : JSON.stringify(Object.fromEntries(formData))};
    // Send data
    let url = `/wl_admin/customize_website/customize_web_pages?action=app_theme_color`;
    $.post(url, data).done(() => {
            $('#submit_app_theme_color, #reset_app_theme_color').prop('disabled', false);
            generateAlert(true, "App theme color successfully updated");
    }).fail(() => {
        $('#submit_app_theme_color, #reset_app_theme_color').prop('disabled', false);
        generateAlert(false, "Something went wrong");
    });
}