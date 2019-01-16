window.onload = init();
// General quick solution just for demo, to be replaced

function init() {
    sessionStorageDataCheckAndRestore();
    updateStats();
}

function sessionStorageDataCheckAndRestore() {
    var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
    if (sessionStorage.getItem(SESSION_STORE_KEY_NAME)) {
        var sess_json = JSON.parse(sessionStorage.getItem(SESSION_STORE_KEY_NAME));
        var time_gap = (new Date().getTime() - sess_json.DUMP_TIME) / 1000;
        console.log('time gap:', time_gap);
        if (time_gap < sess_json.STORE_AGE) {
            $(".egAlertTop strong").html(sess_json.MSG);
            $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
        }
        sessionStorage.removeItem(SESSION_STORE_KEY_NAME);
    }
}

function updateStats() {
    var url = "/api/v1/wl_admin/ajax_homepage";
    $.getJSON(url, function (json_data) {
        $('#user_count').html(json_data.user_count);
        $('#test_count').html(json_data.test_count);

        var data_names = [];
        var data_vals = [];
        var bg_colors = [];
        $.each(json_data.exam_dist, function (_, node) {
            data_names.push(node[0]);
            data_vals.push(node[1]);
            bg_colors.push(getRandomColorHex2());
        });
        if (data_vals.length) {
            var pieChart = new Chart($('#exam_dist'), {
                type: 'pie',
                data: {
                    datasets: [{
                        data: data_vals,
                        backgroundColor: bg_colors,
                    }],
                    labels: data_names
                },
                options: {
                    responsive: true,
                    legend: {
                        display: true,
                    },
                    maintainAspectRatio: false,
                }
            });
        } else {
            $('#exam_dist').parent().html('<h2>No Data</h2>');
        }
    });
}

function getRandomColorHex1(name) {
    var hex = "",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += name.charCodeAt(i - 1);
    }
    return color;
}

function getRandomColorHex2() {
    var hex = "0123456789ABCDEF",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += hex[Math.floor(Math.random() * 16)];
    }
    return color;
}