(function() {

    //function to get a casual time diff. between a date and todays date.
    // casual_time_arr holds the time diff. strings.
    let toCasualTimeDiff = function(timeval) {
        let today = Date.now();
        let thatDay = timeval.getTime();
        let timeDiff = (Math.abs(today - thatDay) / (1000 * 60 * 60 * 24));
        let casual_time_diff = 'a little while ago';
        let casual_time_arr = [
          "less than a day ago",
          "less than 2 days ago",
          "less than 3 days ago",
          "less than 4 days ago",
          "less than a week ago",
          "less than 2 weeks ago",
          "less than a month ago",
          "less than a six months ago",
          "less than a year ago",
          "more than a year ago"];

        if (timeDiff <= 1.5 && timeDiff > -1) {
        casual_time_diff = casual_time_arr[0];
        }
        else if (timeDiff <= 2.5 && timeDiff > 1.5) {
          casual_time_diff = casual_time_arr[1];
        }
        else if (timeDiff <= 3.5 && timeDiff > 2.5) {
          casual_time_diff = casual_time_arr[2];
        }
        else if (timeDiff <= 4.5 && timeDiff > 3.5) {
          casual_time_diff = casual_time_arr[3];
        }
        else if (timeDiff <= 7.5 && timeDiff > 4.5) {
          casual_time_diff = casual_time_arr[4];
        }
        else if (timeDiff <= 14.5 && timeDiff > 7.5) {
          casual_time_diff = casual_time_arr[5];
        }
        else if (timeDiff <= 31.5 && timeDiff > 14.5) {
          casual_time_diff = casual_time_arr[6];
        }
        else if (timeDiff <= 186.5 && timeDiff > 31.5) {
          casual_time_diff = casual_time_arr[7];
        }
        else if (timeDiff <= 365.5 && timeDiff > 186.5) {
          casual_time_diff = casual_time_arr[8];
        }
        else if (timeDiff > 365.5) {
          casual_time_diff = casual_time_arr[9];
        }
        return casual_time_diff;
      }

    TestSeries.controller("CurrentAffairsCtrl", [
        "$scope",
        "$http",
        function($scope, $http) {
            window.load_new_page = function(d) {
                if ($scope.page_num != d) {
                    $scope.load_new_page_sc(d);
                }
            }
            $scope.load_new_page_sc = function(d) {
                $scope.load(d);
                $("html, body").animate({ scrollTop: $("#ca-list-container").offset().top - 45}, 1500);
            }
            $scope.API_response = {};
            $scope.current_affairs_list = [];
            $scope.loading_items = [0,1,2,3,4,5,6,7];
            $scope.vernacularStaticTextContent = null;

            $scope.load = function(p) {
                getVernacularTextContent(getLanguageCode());
                p = p || 1;
                $scope.page_num = p;
                $scope.get_ca_list(
                    "GET",
                    "/api/v1/currentAffairs?action=get_all_current_affairs&page=" + `${p}`,
                    p
                );
            };

            $scope.get_ca_list = function(req_method, req_url, p_num) {
                var req = {
                    method: req_method,
                    url: req_url,
                    headers: {
                        "Content-Type": "application/json"
                    }
                };

                $http(req).then(
                    function(response) {
                        if (response.data.status) {
                            // ca_array stores arrays which in turn stores the data of each ca_item item
                            let ca_array = [];
                             //API response data item structure- [0-ID, 1-Title, 2-date_time]
                            response.data.result.data.data.forEach((item) => {

                                // current-affairs list view array structure:
                                // [id, title, title_date, casual_time_diff ,posted_date, postURL]
                                let ca_item = [];
                                ca_item.push(item[0]);
                                ca_item.push(item[1]);

                                //extract the date from the title
                                let dateString = item[2];
                                let date = new Date(dateString);

                                //push date only if it is a valid date.
                                // ca_item.push(isFinite(date.getDate()) ? date.getDate() : '');
                                var hold=item[1].split('-')[1];
                                hold = hold.trim();    // remove whitespace from the beginning and end
                                hold=hold.split(' ');
                                var update_date="";
                                var overflow=hold.includes("&");
                                if(overflow)
                                {
                                      update_date=hold[1]+' '+hold[2]+' '+hold[3];
                                }
                                else
                                {
                                  update_date=hold[1];
                                }
                                ca_item.push(update_date);
                                //get casual time diff betwenn today and the day article was posted.
                                ca_item.push(toCasualTimeDiff(date));
                                ca_item.push(`current_affair/${item[0]}`);
                                if (overflow)
                                {
                                  ca_item.push(1);
                                }
                                else {
                                  ca_item.push(0);
                                }
                                ca_array.push(ca_item);
                            })
                            $('#loading-cards').remove();
                            $scope.current_affairs_list = ca_array;

                            let html_footer = '';
                            $.each(pagination(p_num, Math.ceil(response.data.result.data.total_count/10)), function(_, data){
                                if(isNaN(data)) {
                                    html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                                } else {
                                    html_footer += `
                                        <li class="page-item ${(p_num == data) ? 'active' : ''}" onclick="load_new_page(${data})">
                                            <a class="page-link">${data}</a>
                                        </li>`;
                                }
                            });
                            let final_ul = `<ul class="pagination pagination-md justify-content-center"> ${html_footer} </ul>`
                            $('#page_f').html(final_ul);
                        }
                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                );
            };
            function pagination(current, last) {
                // pagination system with dots. Lower the diff to support narrow screens
                var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
                for (var i = 1; i <= last; i++) {
                    if (i == 1 || i == last || i >= left && i < right) {
                        if (prev_i && i - prev_i != 1) {
                            paginationData.push(' . . . ');
                        }
                        paginationData.push(i);
                        prev_i = i;
                    }
                }
                return paginationData;
            }

            // Get text data for different languages from json file to use on page
            function getVernacularTextContent(lang_code) {
                var json_file_path= 'static/json/final_static_text_json/current_affairs_'+lang_code+'.json'
                $http.get(json_file_path).then(function Success(response) {
                    $scope.vernacularStaticTextContent = response.data;
                },
                function Error(response) {
                    if (response.status == 404) {
                        getVernacularTextContent("1")
                    }
                });
            }

            // initialize language code
            function getLanguageCode() {
                var languageCode = $.cookie("lang");
                if (!languageCode) {
                    languageCode = "1"
                }
                return languageCode
            }
        }
    ]);
})(angular);
