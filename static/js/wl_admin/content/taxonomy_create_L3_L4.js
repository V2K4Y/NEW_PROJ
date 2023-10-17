"use strict";

window.onload = init();

function init() {
    $('.card_001').fadeIn(500);
}

function updatePostButtonAction(level4=false) {
    $('#step_1').hide();
    $('#step_2').html(getTaxonomyLevels(level4));
    if (!level4) {
        $('#step_2 .question_tags').select2({
            tags: true,
            width: '100%',
            tokenSeparators: [','],
            multiple:true,
            language: {
                noResults: function(){
                    return "Create question Tags";
                }
            },
        });
        $.get( "/wl_admin/content/add_categories?action=get_l3_tag_ids").done(function(resp) {
            if(resp.status) {
                var html = '';
                $.each(resp.result.data.l3_tags, function(index, l3_tag) {
                    html += `<option value="${l3_tag[0]}">${l3_tag[1]}</option>`;
                });
                $('select[name=l3_tag_id').html(html);
            } else {
                alertUpdate(0, resp.msg);
            }
        }).fail(function(resp) {
            alertUpdate(0, "Something went wrong");
        });
    }
    updateL0("L2");
    $('#step_2').fadeIn(1200);
}

function buttonBackClick() {
    $('#step_2').hide();
    $('#step_1').fadeIn(1000);
    $('#step_2').html('');
}

function getTaxonomyLevels(level4=false) {
    var html = `
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 0</button>
                <div class="btn btn-sm btn-light taxonomy_body " type="button">
                    <form>
                        <select id='L0' name='L0' onchange="Order(this.value, 'qs_L0');" required>
                        </select>
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 1</button>
                <div class="btn btn-sm btn-light taxonomy_body" type="button">
                    <form>
                        <select id='L1' name='L1' onchange="Order(this.value, 'qs_L1');" required>
                        </select>
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 2</button>
                <div class="btn btn-sm btn-light taxonomy_body" type="button">
                    <form>
                        <select id='L2' name='L2' onchange="Order(this.value, 'qs_L2');" required>
                        </select>
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
        </div>
        `;
    var form_html = '';
    if (level4) {
        html += `
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 3</button>
                <div class="btn btn-sm btn-light taxonomy_body" type="button">
                    <form>
                        <select id='L3' name='L3' onchange="Order(this.value, 'qs_L3');" required>
                        </select>
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
        </div>
            `;

        form_html += `
        <form class = "add_new_category_form">
            <div class="form-group row justify-content-center">
                <label class="col-md-4 col-md-push-2 col-form-label" for="text-input">New <b><u>Level ${level4 ? 4 : 3}</u></b> name <sup class="red">*</sup></label>
                <div class="col-md-6">
                    <input class="form-control" type="text" name="level_name" required>
                    <input class="form-control" type="number" name="level_val" value=${level4 ? 4 : 3} style="display: none;" required>
                    <input type="submit" style="display: none;">
                </div>
            </div>
        </form>
        `;
    }
    else{
        form_html += `
        <form class = "add_new_category_form">
            <div class="form-group row justify-content-center">
                <label class="col-md-4 col-md-push-2 col-form-label" for="text-input">New <b><u>Level ${level4 ? 4 : 3}</u></b> name <sup class="red">*</sup></label>
                <div class="col-md-6">
                    <input class="form-control" type="text" name="level_name" required>
                    <input class="form-control" type="number" name="level_val" value=${level4 ? 4 : 3} style="display: none;" required>
                </div>
            </div>
            <div class="form-group row justify-content-center">
                <label class="col-md-4 col-md-push-2 col-form-label" for="text-input">Section Tag</label>
                <div class="col-md-6">
                    <select class="form-control l3_tag_id" name="l3_tag_id">
                    </select>
                </div>
            </div>
            <div class="form-group row justify-content-center">
                <label class="col-md-4 col-md-push-2 col-form-label" for="text-input">Question Tags <sup class="optional">optional</sup></label>
                <div class="col-md-6">
                    <select class="form-control question_tags" multiple="true" name="question_tags">
                    </select>
                    <input type="submit" style="display: none;">
                </div>
            </div>
        </form>
        `;
    }
    html = `
        <!-- Taxonomy -->
        <div class="row justify-content-center">
            <div class="text-center">
                ${html}
            </div>
        </div>
        <!-- Input new level -->
        <hr class="my-4">
            ${form_html}
        <!-- Button Actions -->
        <div class="row justify-content-center">
            <div>
                <button class="btn btn-sm btn-warning" type="button" onclick="buttonBackClick()">
                    <i class="fa fa-arrow-left"></i> Back
                </button>
                <button class="btn btn-sm btn-primary" type="button" onclick="submit()">
                    <i class="fa fa-dot-circle-o"></i> Submit
                </button>
            </div>
        </div>
        `;
    return html;
}

function submit() {
    var form_valid = true;
    $.each($('#step_2').find('form'), function(_, form) {
        if(!form.checkValidity()) {
            $(form).find(':submit').click();
            form_valid = false;
            alertUpdate(0, "Required fields missing");
            return false;
        }
    });

    if(form_valid) {
        var data = {};
        data['level_val'] = parseInt($('input[name=level_val').val());
        data['level_name'] = $('input[name=level_name').val();
        data['l2_id'] = parseInt($('#L2').val());
        data['question_tags'] = $('select[name=question_tags').val();
        data['l3_tag_id'] = $('select[name=l3_tag_id').val();
        if(data['level_val'] === 4) {
            data['l3_id'] = parseInt($('#L3').val());
        }
        data = JSON.stringify(data);
        $.post( "/wl_admin/content/add_categories", data).done(function(resp) {
            if(resp.status) {
                $('#step_2 .add_new_category_form')[0].reset();
                if ($('#step_2 .add_new_category_form .question_tags')[0] !== undefined) {
                    $('#step_2 .add_new_category_form .question_tags').val('').trigger('change')
                }
                alertUpdate(1, resp.msg);
            } else {
                alertUpdate(0, resp.msg);
            }
        }).fail(function(resp) {
            alertUpdate(0, "Something went wrong");
        });
    }
}

function alertUpdate(status, msg) {
    // Remove existing classes
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    // Update class
    if(status == 1) {
        $('.egAlertTop div').addClass('alert-success');
    } else {
        $('.egAlertTop div').addClass('alert-danger');
    }
    // Update message
    $('.egAlertTop strong').html(msg);
    // Alert
    $(".egAlertTop").fadeIn(500).delay(2000).fadeOut();
}