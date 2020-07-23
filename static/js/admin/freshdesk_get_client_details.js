var CLIENT_DATA = {};

window.onload = init();

function init() {
        var url = '/admin/freshdesk_get_client_details?action=get_client_details';
        var request_ds = {
            'client_id': getUrlArgument('client_id')
        };
        $.get (url, request_ds, function(resp) {
            if (resp.status) {
                var data = resp.result.data;
                CLIENT_DATA = data;
                let table = generateTable();
                $('#getTable').html(table);
            }
            else {
                let html = '<b style="color:red;">Invalid url</b>';
                $('#getTable').html(html);
            }
        });

}
function getUrlArgument(arg) {
    // Get arguments from URL
    let vars = {};
    window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
}


function generateTable(){
  var html='';
  html+=
`<table border="1" cellpadding="5" cellspacing="5" width="50%" style="margin:auto">
    <tr>
         <th>Id</th>
         <td id="id" style="text-align:center">${CLIENT_DATA['id']}</td>
    </tr>
    <tr>
        <th >Name</th>
        <td id="brand_name" style="text-align:center">${CLIENT_DATA["name_brand"]}</td>
    </tr>

    <tr>
        <th>Email</th>
        <td id="contact_email" style="text-align:center"> ${CLIENT_DATA['contact_email']}</td>
    </tr>
    <tr>
        <th>Phone No.</th>
        <td id="contact_no" style="text-align:center">${CLIENT_DATA['contact_no']} </td>
    </tr>
    <tr>
        <th>Website</th>
        <td id="fqdn" style="text-align:center">${CLIENT_DATA['fqdn']} </td>
    </tr>
  </table>`
;
return html;
}
