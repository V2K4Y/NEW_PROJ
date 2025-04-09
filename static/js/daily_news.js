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
                $("html, body").animate({ scrollTop: $("#news-list-container").offset().top - 60 }, 1500);
            }
            $('body').on('language_set', function() {
                $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
                getVernacularTextContent(getLanguageCode());
            });
            $scope.API_response = {};
            $scope.news_array = null;
            $scope.load_items = [0,1,2,3,4,5];
            $scope.vernacularStaticTextContent = null;
            const month_names_short = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];

            $scope.load = function(p) {
                getVernacularTextContent(getLanguageCode())
                p = p || 1;
                $scope.get_news(
                    "GET",
                    "/api/v1/currentNews?action=get_all_current_news&page=" + `${p}`,
                    p
                );
                $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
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
                            $scope.daily_news_count = response.data.result.data.total_count;
                            // news_array stores arrays which in turn stores the data of each news item
                            let news_array = [];
                            response.data.result.data.data.forEach((item) => {
                                // news item array structure: [title, content, formatted date, hasImgUrl boolean, imageURL]
                                let news_item = [];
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
                                news_array.push(news_item);
                            })
                            // Hide the loading cards as we get the API response with data.
                            $('#loading-cards').remove();
                            // Set the news data to populate the news cards.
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
                            let final_ul = `<ul class="pagination pagination-md justify-content-center"> ${html_footer} </ul>`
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
                    if ($(event.target).text() === $scope.vernacularStaticTextContent['link_text_1']) {
                        $(event.target).text($scope.vernacularStaticTextContent['link_text_3']);
                    }

                    else if ($(event.target).text() === $scope.vernacularStaticTextContent['link_text_3']) {
                        $(event.target).text($scope.vernacularStaticTextContent['link_text_1']);
                    }
                }
            };
            function pagination(current, last) {
                // pagination system with dots. Lower diff to support narrow screens
                var diff = 4, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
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