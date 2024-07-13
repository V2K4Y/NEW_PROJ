(function() {

    TestSeries.controller("DailyNewsCtrl", [
        "$scope",
        "$http",
        function($scope, $http) {
            window.load_new_page = function(d) {
                $scope.load_new_page_sc(d);
            }
            $scope.load_new_page_sc = function(d) {
                $scope.load(d);
                $("html, body").animate({ scrollTop: $("#news-list-container").offset().top - 55 }, 1500);
            }
            $scope.API_response = {};
            $scope.news_array = null;
            $scope.load_items = [0,1,2,3];
            $scope.vernacularStaticTextContent = null;
            const month_names_short = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
            $('body').on('language_set', function() {
                getVernacularTextContent(getLanguageCode());
            });
            $scope.load = function(p) {
                getVernacularTextContent(getLanguageCode())
                p = p || 1;
                $scope.get_news(
                    "GET",
                    "/api/v1/currentNews?action=get_all_current_news&page=" + `${p}`,
                    p
                );
            };

            $scope.get_news = function(req_method, req_url, p_num) {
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
                            // display loading cards on initial load only till data is received, then set it to display-none and real news cards load swiftly.
                            $('#loading-cards').addClass("d-none");
                            $scope.daily_news_count = response.data.result.data.total_count;
                            // news_array stores arrays which in turn stores the data of each news item
                            let news_array = [];
                            response.data.result.data.data.forEach((item) => {
                                // news item array structure: 
                                //[0-title, 1-content, 2-formatted_date, 3-hasImgUrl_boolean, 4-imageURL, 5-WhatsApp_ShareURL]
                                let news_item = [];
                                let whatsapp_link = '';
                                news_item.push(item[1]);
                                news_item.push(item[2]);
                                let ev = new Date (item[3]);

                                // format date to DD MMM YYYY
                                news_item.push(month_names_short[ev.getMonth()] + ' ' + ev.getUTCDate() + ', ' +ev.getFullYear())
                                
                                if(item[4] != null)
                                  news_item.push(true) 
                                else 
                                  news_item.push(false)
                                
                                news_item.push(item[4]);

                                //Encode the title and content of news after applying (WhatsApp) formatting.
                                whatsapp_link = encodeURI('https://wa.me/?text='+`*${item[1]}*`+'\n'+'_'+item[2]+'_'+'\n\n*Read more on:*' + location.hostname + '/daily_news');
                                news_item.push(whatsapp_link);
                                news_array.push(news_item);
                            })
                            $scope.news_array = news_array;
                                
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
                            let final_ul = `<ul class="pagination justify-content-center"> ${html_footer} </ul>`
                            $('#page_f').html(final_ul);
                            removeBaseLoader();
                        }
                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                );
                $scope.click_me = function(event) {
                    $(event.target).prev().toggleClass('line-clamp');
                    if ($(event.target).text() == 'Read full coverage') {
                        //show whatsapp share button only when news is exanded by user.
                        $(event.target).next().toggleClass('d-none');
                        $(event.target).parent().parent().toggleClass('shadow');
                        $(event.target).text("Read Less");
                    }

                    else if ($(event.target).text() == 'Read Less') {
                        $(event.target).text("Read full coverage")
                        //show whatsapp share button only when news is exanded by user.
                        $(event.target).next().toggleClass('d-none');
                        $(event.target).parent().parent().toggleClass('shadow');
                    }
                }
            };
            function pagination(current, last) {
                // pagination system with dots. Lower diff to support narrow screens
                var diff = 2, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
                for (var i = 1; i <= last; i++) {
                    if (i == 1 || i == last || i >= left && i < right) {
                        if (prev_i && i - prev_i != 1) {
                            paginationData.push(' ... ');
                        }
                        paginationData.push(i);
                        prev_i = i;
                    }
                }
                return paginationData;
            }

            // Get text data for different languages from json file to use on page
            function getVernacularTextContent(lang_code) {
                var json_file_path= 'static/json/final_static_text_json/daily_news_'+lang_code+'.json'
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
                var languageCode = $.cookie("lang") || getDefaultLang();
                if (!languageCode) {
                    languageCode = "1"
                }
                return languageCode
            }
        }
    ]);
})(angular);