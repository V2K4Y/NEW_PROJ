function read_files_and_render_details() {
	var table_HTML = "";
	var all_files = document.getElementById('upload_json_files').files;
	var tbl = document.createElement('table');
	tbl.style.width = '100%';
	tbl.style.borderCollapse = "collapse";
	tbl.setAttribute('border', '1');
	var cb_ind = 0;
	for ( var i = 0; i <all_files.length; i++ ) {
		const selectedFile = all_files[i];
		var reader = new FileReader();
		reader.onload = (function(theFile) {
			return function(e) {
				var test_json = JSON.parse( e.target.result );
				var test_name = test_json[ "test_name" ];
				var language_available = test_json[ "lang_supported" ];
				var language_available_text = [];
				var first_lang_id = language_available[ 0 ];
				for ( var lang_index=0; lang_index <language_available.length; lang_index++ ) {
					var lang_id = language_available[ lang_index ];
					language_available_text[ lang_id ] = lanuguage_map_json[ lang_id ][ "fullname" ] + " ("+ lanuguage_map_json[ lang_id ][ "lang_code" ] + ")";
					// if ( lang_id == 1 ) {
					// 	language_available_text[lang_id] = "English";
					// }
					// else if ( lang_id == 2 ) {
					// 	language_available_text[lang_id] = "Hindi";
					// }
					// else if ( lang_id == 4 ) {
					// 	language_available_text[lang_id] = "Telugu";
					// }
					// else if ( lang_id == 4 ) {
					// 	language_available_text[lang_id] = "Telugu";
					// }
				}
				var section_data = test_json[ "sections" ];
				var sections_name = "";
				var is_sectional_timing = test_json[ "sectional_timing" ];
				for ( var ind = 0; ind < section_data.length; ind++  ) {
					if ( sections_name.length > 0 ) {
						sections_name += ", ";
					}
					sections_name += section_data[ ind ][ "sec_name" ][ first_lang_id ];
					if ( is_sectional_timing ) {
						sections_name += "("+section_data[ ind ][ "sec_time" ]+" Secs)";
					}
				}
				var tr_data = {
					"Test-Name": test_name,
					"L4-Name": test_name,
					"Languages": language_available_text,
					"Test-Time": test_json[ "duration" ] + " Seconds",
					"Sectional-Time" : test_json[ "sectional_timing" ],
					"Available-Sections" : sections_name,
					"Merge-Five-Option" : "1",
					"Shuffle-ON" : "1",
					"Json-Val": e.target.result
				};
				var tbdy = document.createElement('tbody');
				tbdy.style.borderTop = "25px solid white";
				var th = document.createElement('th');
				th.style.background = "aliceblue";
				var thr = document.createElement('tr');
				th.appendChild( document.createTextNode( test_name ) );
				th.setAttribute( 'colSpan', '2' );
				thr.appendChild( th );
				tbdy.appendChild( thr );
				for (var i = 0; i < 1; i++) {
					for ( td_key in tr_data ) {
						var tr = document.createElement('tr');
						if ( td_key == "Json-Val" ) {
							tr.setAttribute( "style", "display:none" );
						}
						var td = document.createElement('td');
						td.appendChild( document.createTextNode( td_key ) );
						td.setAttribute( "style", "max-height: 200px;display: inline-block;overflow: auto;border:none;" );
						tr.appendChild(td);
						var td = document.createElement('td');
						td.setAttribute( "style", "max-height: 200px;display: inline-block;border:none;" );
						if ( td_key == "Test-Name" || td_key == "L4-Name" || td_key == "Json-Val" ) {
							var input = document.createElement( "input" );
							input.setAttribute( "name", td_key );
							input.setAttribute( "type", "input" );
							input.setAttribute( "style", "width:100%;" );
							input.setAttribute( "value", tr_data[ td_key ] );
							td.appendChild( input );
						}
						else if ( td_key == "Languages" ) {
							for ( this_lang in tr_data[ td_key ] ) {
								var input = document.createElement( "input" );
								input.setAttribute( "type", "checkbox" );
								input.setAttribute( "name", td_key );
								input.setAttribute( "id", td_key+cb_ind+"_"+this_lang );
								input.setAttribute( "value", this_lang );
								input.setAttribute( "checked", true );
								var label = document.createElement( "label" );
								label.innerHTML = tr_data[ td_key ][ this_lang ];
								label.setAttribute( "for",td_key+cb_ind+"_"+this_lang );
								td.appendChild( input );
								td.appendChild( label );
							}
						}
						else if ( td_key == "Merge-Five-Option" || td_key == "Shuffle-ON" ) {
							var input = document.createElement( "input" );
							input.setAttribute( "type", "checkbox" );
							input.setAttribute( "name", td_key );
							input.setAttribute( "id", td_key+cb_ind );
							input.setAttribute( "value", tr_data[ td_key ] );
							var label = document.createElement( "label" );
							if ( td_key == "Merge-Five-Option" ) {
								label.innerHTML = " ( If five option exists merge into four )";
							}
							else {
								input.setAttribute( "checked", "true" );
								label.innerHTML = " ( Turn on Shuffling ) ";
							}
							td.appendChild( input );
							label.setAttribute( "for", td_key+cb_ind );
							td.appendChild( label );
							cb_ind++;
						}
						else {
							var span = document.createElement( "span" );
							span.setAttribute( "name", td_key );
							// span.setAttribute( "type", "span" );
							span.setAttribute( "style", "width:100%;" );
							span.appendChild(document.createTextNode(tr_data[ td_key ]));
							// span.setAttribute( "value", tr_data[ td_key ] );
							td.appendChild( span );
						}
						// td.appendChild(document.createTextNode(tr_data[ td_key ]));
						tr.appendChild(td);
						tbdy.appendChild(tr);
					}
				}
				tbl.appendChild(tbdy);
				var json_file_cont = document.getElementById( "json_file_content" );
				while (json_file_cont.firstChild) {
					json_file_cont.removeChild(json_file_cont.firstChild);
				}
				json_file_cont.appendChild(tbl);
			};
		})(selectedFile);
		reader.readAsText(selectedFile);
		var file_content = reader.result;
	}
}
var lanuguage_map_json = {};
jQuery.ajax({
	url : "/static/json/languages_map.json",
	dataType : "json",
	success : function( response ) {
		lanuguage_map_json = response;
	}
})
jQuery( "#upload_json_files" ).on( "change", function() {
	read_files_and_render_details();
});

function submit_data_to_url() {
	var data_tables = jQuery( "#json_file_content" ).find( "tbody" );
	var L0 = jQuery( "*[name='L0']" ).val();
	var L1 = jQuery( "*[name='L1']" ).val();
	var L2 = jQuery( "*[name='L2']" ).val();
	var L3 = jQuery( "*[name='L3']" ).val();
	var L5_name_arr = [];
	var Test_Languages = [];
	var L4_name_arr = [];
	var json_val_arr = [];
	var merge_five_opt_arr = [];
	var turn_on_shuffling_arr = [];
	for ( var i = 0; i < data_tables.length; i++ ) {
		var L5_name = data_tables.eq(i).find( "input[name=Test-Name]" ).val();
		var L4_name = data_tables.eq(i).find( "input[name=L4-Name]" ).val();
		var json_val = data_tables.eq(i).find( "input[name=Json-Val]" ).val();
		var merge_five_opt = data_tables.eq(i).find( "input[name=Merge-Five-Option]" ).prop( "checked" )?'1':'0';
		var shuffle_on = data_tables.eq(i).find( "input[name=Shuffle-ON]" ).prop( "checked" )?'1':'0';
		var this_langs = data_tables.eq(i).find( "input[name=Languages]:checked" );
		var lang_vals = [];
		for ( var ind=0; ind<this_langs.length; ind++ ) {
			lang_vals.push( this_langs.eq(ind).val() );
		}
		L5_name_arr.push( L5_name );
		L4_name_arr.push( L4_name );
		json_val_arr.push( json_val );
		merge_five_opt_arr.push( merge_five_opt );
		turn_on_shuffling_arr.push( shuffle_on );
		Test_Languages.push( lang_vals );
	}
	var submit_data_map = {
		"L0"			: L0,
		"L1"			: L1,
		"L2"			: L2,
		"L3"			: L3,
		"base_api_url"	: location.origin + '/',
		"user_cookie"	: "cookie_value",
		"L5_name"		: L5_name_arr,
		"L4_name"		: L4_name_arr,
		"merge_five_opt": merge_five_opt_arr,
		"shuffle_on"	: turn_on_shuffling_arr,
		"json_val"		: json_val_arr,
		"Test_Langs"	: Test_Languages
	};
	
	jQuery.ajax({
		url : location.pathname,
		type: "POST",
		contentType: "application/json",
		data: JSON.stringify( submit_data_map ),
		dataType: 'json',
		success: function( response ) {
			console.log( "Tests are being imported " );
		}
	});
	jQuery(".band").find("button").html("Tests are being imported");
}

function submitCheck() {
	if ( !$('form')[0].checkValidity() ) {
		$("form input[type='submit']").click();
	} else {
		submit_data_to_url();
	}
}