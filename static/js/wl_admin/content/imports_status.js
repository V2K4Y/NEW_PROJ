window.onload = init();

function init() {
    getImportStatus();
}

function getImportStatus(){
	// Send a ajax request and generate the all imports status.
	$.ajax({
		url: "/wl_admin/content/imports_status?action=get_import_list",
		dataType: "json"
	})
	.done(function(response) {
		htmlRendor = ""
		for (var i = 0; i < response.length; i++) {
			id = response[i].id;
			import_type = response[i].import_type;
			import_status = response[i].import_status;
			import_date = localDatetimeString(response[i].import_date);
			msg = response[i].msg == "None" ? "-" : response[i].msg;
			// generate imports status on table.
			htmlRendor += `<tr>
								<td>${id}</td>
								<td>${import_type}</td>
								<td>${import_status}</td>
								<td>${msg}</td>
				                <td style="min-width: 8em;">${import_date}</td>
							</tr>`;
		}
		$("#import_data_body").html(htmlRendor); // Update table
	})
	.fail(function() {
		console.log("error");
	})	
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = formatDate(date);
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function formatDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    return (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
}