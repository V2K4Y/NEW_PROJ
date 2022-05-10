let BOOK_TITLE = "";  
let BOOK_ID = "";  
let BOOK_SUBTITLE = "";
MathJax = {
    chtml: {
        displayAlign: 'left',        // default for indentalign when set to 'auto'
    }
};
window.onload = init();


function init() {
    urlParams = new URLSearchParams(window.location.search);
    BOOK_ID = urlParams.get('book_id');
    getBookData();
}

function getBookData() {
    url = "/api/v1/book_query?action=get_book_data";
    $.get(url, {"book_id": BOOK_ID}, function(resp) {
        if(resp.status) {
            book_data = resp.result.data;
            $("#book_image").attr("src", `http://testseriesbooksproject.edugorilla.com/${book_data['cover_page_minified_image_path']}`);
            BOOK_TITLE = book_data['book_title'];
            BOOK_SUBTITLE = book_data['book_subtitle'];
            $("#book_title").html(BOOK_TITLE);
            $("#book_subtitle").html(BOOK_SUBTITLE);
            let chapter_name_select_html = "<option></option>";
            $.each(book_data['chapter_name'], function(index, chapter) {
                chapter_name_select_html += `<option value="${chapter[0]}">${chapter[1]}</option>`;
            });
            $("#test_id").html(chapter_name_select_html);
        }
    });
    
}

function checkImage(event){
    let file_type = event.target.files[0].type;
    if (file_type === 'image/jpeg' || file_type === 'image/png') {
        if (event.target.files[0].size > 2000000) {
            $('#book_query_evidence_img').val('');
            generateAlert(false, "File size must be less than 2 MB.");
            return false;
        }
    }
    else {
        $('#book_query_evidence_img').val('');
        generateAlert(false, "Invalid Image!");
        return false;
    }
}

function submitQuery() {
    if(!$('#whitelabel_enquiry_form')[0].checkValidity()) {
        $('#whitelabel_enquiry_form').find(':submit').click();
        return false;
    }

    let url = "/api/v1/gen_freshdesk_ticket?action=book_query";
    let chapter_name = $("#test_id option:selected").html();
    let formData = new FormData($('#whitelabel_enquiry_form')[0]);
    formData.set('book_title', BOOK_TITLE);
    formData.set('book_subtitle', BOOK_SUBTITLE);
    formData.set('chapter_name', chapter_name);
    $.ajax({
        url: url,
        type: 'POST',
        data: formData,
        dataType: "json",
        cache: false,
        contentType: false,
        processData: false
    }).done(function(resp) {
        if(resp.status) {
            generateAlert(true, `Your query for Chapter: ${chapter_name} is successfully submitted.`)
            setTimeout(function(){
                window.location.reload();
             }, 5000);
        } else {
            generateAlert(false, "Something went wrong");
        }
    }).fail(function() {
        generateAlert(false, "Server Side Error!");
    });
}

function getQuestionString() {
    let url = "/api/v1/book_query?action=search_question";
    let question_number = $("#question_numbers").val();
    let test_id = $('#test_id').val();
    let total_questions = $("#available_questions").html();
    if (!question_number || question_number > total_questions) {
        $("#question_string").html("Enter Valid Question Number");
        return;
    }
    if(test_id) {
        $.get(url, {"question_number": question_number, 'book_id': BOOK_ID, 'test_id': test_id}, function(resp) {
            if (resp.status) {
                if(resp.result.data) {
                    let resp_data = resp.result.data;
                    $("#sec_id").val(resp_data[0]);
                    $("#q_id").val(resp_data[1]);
                    $("#question_string").html(resp_data[2]);
                    MathJax.typesetPromise();
                } else {
                    $("#question_string").html("Enter Valid Question Number");
                }
            }
        })
    }
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}