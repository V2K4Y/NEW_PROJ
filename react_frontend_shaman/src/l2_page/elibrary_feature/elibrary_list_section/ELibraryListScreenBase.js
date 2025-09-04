import { Component, createRef } from 'react';
import { BASE_URL, banner_styles, egAPICall, getDownloadedData, importAllImages, downloadData, isAppUpdatedToLatestVersion, isIosMwebOpened, isSafariBrowser, getL2IdAndNameFromCOICookie, getParamValueOrPathNameFromMwebURL, removeAllQueryParameterFromURL, isPWAApp, getL2CourseAndItemNameForDownload, overflow_multiline_text_style, isIosOrAndroidOpened } from '../../../Constant';
import { Card } from 'react-bootstrap';
import pdf from './asset/pdf.svg';
import styles from './ELibraryListScreenBase.module.css';
import CartPage from '../../cart_page/cart_page';
import { Loader } from '../../../general_components/loader/Loader';
import ErrorHandling from '../../../general_components/ErrorHandling';
import CardImages from '../../../general_components/CardImage';
import arrow from '../../../assests/video_arrow.svg';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import PWAOpenPDFELibraryModal from '../PWAOpenPDFELibraryModal';
import CourseHighLightsAndDescription from '../../../general_components/CourseHighLightsAndDescription';
import Search from '../../../general_components/Search/Search';

const images = importAllImages(require.context('../../../assests', false, /\.(gif|jpe?g|svg)$/));

export default class ELibraryListScreenBase extends Component {
    constructor(props) {
        super(props);

        this.state = {
            iframe_url_cart_page: null,
            api_call_data_loading: false,
            show_api_call_error_msg: null,
            downloaded_ebook_data: isIosMwebOpened() ? [] : null,
            loader_text: null,
            // As the search parameter is empty and it should have all the data that need to be listed, it is initialised with the initial data that need to be rendered. This search_filter_data variable will have filtered data from Search component
            search_filter_data: this.props.elibrary_course_api_response[6]
        };
        this.ref_cart_page = createRef();
        if (isAppUpdatedToLatestVersion(5.0) && !isIosMwebOpened()) {
            // Only get executed when app is updated.
            this.state.api_call_data_loading = true;
            this.state.downloaded_ebook_data = null;
            this.updateDownloadedData();
        }
    }

    // Forward the 'calculateDescriptionHeight' function to the course highlight and description(child compoennt)
    calculateDescriptionHeight = () => {
        if (this.childRef) {
            this.childRef.calculateDescriptionHeight();
        }
    };

    updateDownloadedData = () => {
        // Get the downloaded data and remove loader.
        getDownloadedData('elib_ds', this.props.elibrary_course_api_response[0], (downloaded_ebook_data) => {
            this.setState({ 
                downloaded_ebook_data: downloaded_ebook_data,
                api_call_data_loading: false
            });
        })
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    updateLoaderState = (loader_state) => {
        this.setState({ api_call_data_loading: loader_state });
        // Reset the loader text state to null.
        if (!loader_state) {
            this.updateLoaderText(null);
        }
    }

    updateLoaderText = (loader_text) => {
        this.setState({ loader_text: loader_text });
    }

    openCartPage = (cart_page_url) => {
        // Open the cart page when to purchase the course.
        this.setState({
            iframe_url_cart_page: cart_page_url
        }, () => {
            this.ref_cart_page.current.cartPageToggleModal();
        });
    }

    render() {
        return (
            <div className="row h-100">
                {this.state.api_call_data_loading
                    ? <Loader loader_text={this.state.loader_text} />
                    : null
                }
                {this.props.elibrary_course_api_response.length > 0 && this.state.downloaded_ebook_data !== null
                    ? <div className="col-12 d-flex flex-column">
                        <div style={banner_styles}>
                            <CardImages image_src={`${BASE_URL}${this.props.elibrary_course_api_response[3]}`} />
                        </div>
                        {/*  
                            1. - "ref={(ref) => this.childRef = ref}"" Pass reference to Parent Component
                            2. - refrence = https://stackoverflow.com/questions/37647061/how-do-i-access-refs-of-a-child-component-in-the-parent-component#answer-46467721
                        */}
                        <CourseHighLightsAndDescription translate={this.props.translate} course_api_response= {this.props.elibrary_course_api_response} ref={(ref) => this.childRef = ref} />
                        <div className='flex-grow-1' style={{ margin: '0.83em 0.7em' }}>
                            <div className={`row ${this.state.search_filter_data?.length === 0 ? 'h-100' : ''}`}>
                                {this.props.elibrary_course_api_response[6].length > 1 
                                    ? <Search data_to_be_filtered={this.props.elibrary_course_api_response[6]} setFilteredData={(data) => this.setState({ search_filter_data: data })} is_folder_screen={false} search_placeholder={this.props.translate('courses.search_placeholder.ebook')} />
                                    : null
                                }
                                {this.state.search_filter_data.filter(elib_ds => elib_ds[3] === this.props.folder_id).map((data, index) => {
                                    return (
                                        <div className={`col-12 col-md-6 col-sm-6 ${index % 2 === 1 ? 'ps-md-0 ps-sm-0' : ''}`} key={data[0]}>
                                            <ELibraryCard
                                                    course_api_response={this.props.elibrary_course_api_response}
                                                    data={data}
                                                    updateLoaderState={this.updateLoaderState}
                                                    updateLoaderText={this.updateLoaderText}
                                                    errorStateHandler={this.errorStateHandler}
                                                    openCartPage={this.openCartPage}
                                                    downloaded_ebook_data={this.state.downloaded_ebook_data}
                                                    allow_e_books_download={this.props.allow_e_books_download}
                                                    updateDownloadedData={this.updateDownloadedData}
                                                    translate={this.props.translate}
                                            />
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>
                    : null
                }
                {this.state.iframe_url_cart_page ? <CartPage translate={this.props.translate} ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={this.props.paymentSuccessCallback} /> : null}
                {this.state.show_api_call_error_msg !== null
                    ? <ErrorHandling errorStateHandler={this.errorStateHandler} />
                    : null
                }
            </div>
        )
    }
}

export class ELibraryCard extends Component {
    /*
        This class is defined to show e-book card.
        Props received:
        1. When called from ELibraryListScreenBase-
            (i) course_api_response - ELibrary Course Data
                DS-
                    0 - course_id
                    1 - course name
                    2 - course logo desktop
                    3 - course logo mobile
                    4 - original price
                    5 - current price
                    6 - [
                            [
                                ebook_id,
                                ebook_name,
                                is_ebook_free,
                                folder_id
                            ]
                    ]
                    7 - is_course_purchased
            (ii) data - ELibrary card data
                    DS- [ebook_id, ebook_name, is_ebook_free, folder_id]
            (iii) updateLoaderState - Function which is responsible to show/hide loader
            (iv) updateLoaderText - Function responsible to update loader text
            (v) errorStateHandler - Function responsible to show error dialog
            (vi) openCartPage - Function responsible to open the cart page for purchase
            (vii) downloaded_ebook_data - Data of downloaded ebooks
        2. When called from VideoListScreenBase-
            (i) course_api_response - Video Course Data
                DS-
                    0 - course_id
                    1 - course name
                    2 - course logo desktop
                    3 - course logo mobile
                    4 - original price
                    5 - current price
                    6 - [
                            [
                                video_id,
                                video_name,
                                video_duration,
                                video_thumbnail_link,
                                is_video_free,
                                study_material_data,
                                folder_id,
                                folder_name
                            ]
                    ]
                    7 - is_course_purchased
                    8 - course_validity
            (ii) data - Video's study material pdf data
                DS of data = [pdf_id, pdf_name, video_id, video_name]
            (iii) video_pdf - It contains a boolean value to decide whether it is called to show video's pdf or ebook's pdf.
            (iv) updateLoaderState - Function which is responsible to show/hide loader
            (v) errorStateHandler - Function responsible to show error dialog
    */
    constructor(props) {
        super(props);

        this.state = {
            ebook_download_completed: false,
            show_api_call_error_msg: null,
            show_progress_bar: false,
            download_percent: 0,
            open_pdf_url_pwa: null
        };
    }

    async getEbookData(ebook_file_id, successCallback, errorCallback, is_download = false, is_video_pdf = false) {
        // To get the url of e-book/video pdf.
        let opt_req_parameters = {};
        if (is_video_pdf) {
            if (this.props.video_pdf === 'video_course_pdf') {
                opt_req_parameters = {
                    data: {
                        'action': 'get_study_material_dropbox_file_url',
                        'course_id': this.props.course_api_response[0],
                        'video_id': this.props.data[2],
                        'dropbox_file_id': ebook_file_id
                    },
                    method: 'POST'
                };
            } else {
                opt_req_parameters = {
                    data: {
                        'action': 'get_live_class_study_material_dropbox_file_url',
                        'course_id': this.props.course_api_response[0],
                        'live_class_id': this.props.data[2],
                        'dropbox_file_id': ebook_file_id
                    },
                    method: 'POST'
                };
            }
        } else {
            opt_req_parameters = {
                data: {
                    'action': 'get_ebook_course_selected_ebook_open_url',
                    'course_id': this.props.course_api_response[0],
                    'dropbox_ebook_file_id': ebook_file_id
                },
                method: 'POST'
            };
            if (is_download) {
                opt_req_parameters['data']['request_for_download'] = 'download_ebook';
            }
        }
        // API call for pdf url
        let url = '/api/v1/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        if (resp.status) {
            // Callback to be executed either to download ebook or open it directly.
            successCallback(resp.result.data);
        } else {
            this.props.errorStateHandler(resp.msg);
            errorCallback();
        }
    }

    async eBookClickHandler(dropbox_ebook_file_id, is_video_pdf = false) {
        // Add a global function which Swift can call when passing control to React
        window.eBookViewClose = (ebook_code) => {
            /*
                This function is called when ebook is successfully opened or when when there is any error.
                Code number significance: 1 shows that ebook is successfully opened and all other code signifies that error has been occurred. 
                      1 - Ebook opened successfully
                    100 - Missing PDF data received from React
                    101 - Malformed PDF URL format
                    102 - Failed to parse PDF data from User Default storage
                    103 - PDF Document is nil
             */
            if (ebook_code !== 1) {
                // Show the error message if pdf is invalid
                this.props.errorStateHandler(`An error occurred while opening the PDF. Error Code: ${ebook_code}`);
            }
            this.props.updateLoaderState(false);
        }

        if (!is_video_pdf && isAppUpdatedToLatestVersion(6.4) && Object.keys(this.props.downloaded_ebook_data).includes(dropbox_ebook_file_id)) {
            // If ebook id present, then open from downloade storage
            let msg_wv = {
                'wv_action': 'open_ebook_pdf',
                'wv_data': isAppUpdatedToLatestVersion(7.2) && isIosOrAndroidOpened()
                        ? JSON.stringify({
                            'ebook_data': this.props.downloaded_ebook_data[dropbox_ebook_file_id][1],
                            'ebook_id': dropbox_ebook_file_id
                        })
                        : this.props.downloaded_ebook_data[dropbox_ebook_file_id][1]
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            return;
        }

        this.props.updateLoaderState(true);
        await this.getEbookData(
            dropbox_ebook_file_id,
            (ebook_data) => {
                if (isPWAApp()) {
                    const url = `${BASE_URL}/static/media/open_ebook_mweb.html?digest=${btoa(JSON.stringify(is_video_pdf ? ebook_data.dropbox_temp_link : ebook_data))}`;
                    this.setState({open_pdf_url_pwa: url});
                    return;
                }
                const ebook_pdf_data = is_video_pdf ? ebook_data.dropbox_temp_link : ebook_data
                // Sending msg to Swift to open pdf
                let msg_wv = {
                    'wv_action': 'open_ebook_pdf',
                    'wv_data': isAppUpdatedToLatestVersion(7.2) && isIosOrAndroidOpened()
                                ? JSON.stringify({
                                    'ebook_data': ebook_pdf_data,
                                    'ebook_id': dropbox_ebook_file_id
                                })
                                : ebook_pdf_data
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            },
            () => this.props.updateLoaderState(false),
            false, 
            is_video_pdf
        );

        if (getParamValueOrPathNameFromMwebURL('ebook_id')) {
            removeAllQueryParameterFromURL();
        }
    }

    updateProgressBarState = (show_progress_bar) => {
        this.setState({ show_progress_bar: show_progress_bar });
    }

    async downloadEbook(course_id, course_name, download_item_id, download_item_name, override_function_definition_to_resume_download = false) {
         /*
            1. This function is invoked in two scenarios:
                (i) When the user taps the download icon.
                (ii) When the user returns to the screen and the download is still in progress.
            
            2. The 'override_function_definition_to_resume_download' parameter indicates the context in which the function is called.
                - If true, it means the function is being called to resume an ongoing download and we need to override the global window functions defined in Constant.js.
        */
        const updateLoaderOrProgressBarState = (state_value) => {
            isIosMwebOpened() ? this.props.updateLoaderState(state_value) : this.updateProgressBarState(state_value);
        }
        updateLoaderOrProgressBarState(true);

        // Get the e-book url and send message to Swift to download it.
        await this.getEbookData(
            download_item_id,
            (ebook_data) => {
                // It will return the array containing [l2_name, course_name, download_item_name]
                // If app is updated, then it will return the encoded values to prevent any invalid string character error
                const download_data_name_list = getL2CourseAndItemNameForDownload(`${ebook_data.l2_name}`, `${course_name}`, `${download_item_name}`);
                // Message send to Swift to start the download and execute post download function.
                downloadData(ebook_data.l2_id, download_data_name_list[0], course_id, download_data_name_list[1], download_item_id, download_data_name_list[2], ebook_data.dropbox_temp_link, 'elib_ds', this.updateProgressBarState, this.props.errorStateHandler, () => {
                    this.setState({ ebook_download_completed: true }, () => {
                        // Update state with downloaded data
                        this.props.updateDownloadedData();
                    });
                }, (percent) => {
                    this.setState({ download_percent: percent });
                }, this.props.updateLoaderState, this.props.updateLoaderText, override_function_definition_to_resume_download)
            },
            () => updateLoaderOrProgressBarState(false),
            true
        );
    }

    hidePWAOpenPDFModalAndLoader = () => {
        this.setState({ open_pdf_url_pwa: null});
        this.props.updateLoaderState(false);
    }

    componentDidMount() {
        // To check whether we need to open the pdf. This case implies that user navigates here from URL.
        const ebook_id = getParamValueOrPathNameFromMwebURL('ebook_id');
        if (ebook_id !== null && ebook_id === this.props.data[0]) {
            if (this.props.data[2] || this.props.course_api_response[7]) {
                this.eBookClickHandler(this.props.data[0], false);
            } else {
                this.props.openCartPage(BASE_URL + `/cart/exam_package/0?ebco_id=${this.props.course_api_response[0]}`);
                removeAllQueryParameterFromURL();
            }
        }

        // Call the "downloadEbook" function if 'ongoing_download_data' is present and it contains the same course and ebook course id to update the download progress percent.
        if (window.ongoing_download_data && window.ongoing_download_data[2] === this.props.course_api_response[0] && window.ongoing_download_data[4] === this.props.data[0]) {
            this.downloadEbook(window.ongoing_download_data[2], window.ongoing_download_data[3], window.ongoing_download_data[4], window.ongoing_download_data[5], true);
        }
    }

    render() {
        return (
            // Click is enabled on whole card in case of study matertial pdfs
            <Card className={styles.elibrary_list_card} onClick={() => this.props.video_pdf ? this.eBookClickHandler(this.props.data[0], true) : null}>
                <Card.Body style={{ padding: '0rem' }}>
                    <div className="row" >
                        <div className={`col-2  ${styles.ebook_pdf_img_container}`}>
                            <div className='d-flex h-100'>
                                <img className='m-auto' style={{ width: '35px' }} loading='lazy' src={pdf} alt='pdf-img'></img>
                            </div>
                        </div>
                        <div className="col-7" style={{ margin: 'auto 0', paddingInlineStart: '0' }}>
                            <div className="row">
                                <span className={`col-12 ${styles.ebook_name}`} style={{...overflow_multiline_text_style}}>{this.props.data[1]}</span>
                            </div>
                        </div>
                        <div className="col-3" style={{ margin: 'auto 0', paddingInlineStart: '0' }}>
                            {this.props.video_pdf
                                ? <img className={this.props.app_language === 'ar' ? styles.rtl_arrow : styles.ltr_arrow} style={{ width: '25px' }} src={arrow} alt='arrow'></img>
                                : this.props.data[2] || this.props.course_api_response[7]
                                    ? <div className='d-flex align-items-center ps-0 pe-0 justify-content-evenly'>
                                        {isAppUpdatedToLatestVersion(5.0)
                                            ? this.state.ebook_download_completed || Object.keys(this.props.downloaded_ebook_data).includes(this.props.data[0])
                                                ? <img loading='lazy' src={images['download_completed.svg']} alt='download-completed' style={{ width: '1.8em' }}></img>
                                                /* Show the download icon under these conditions:
                                                    1. Opened in the iOS app
                                                    2. On mWeb: When download is aloowed by admin.
                                                    3. Hide the download icon in Safari browser because PDFs opened only instead of downloading.
                                                */
                                                : !isIosMwebOpened() || (this.props.allow_e_books_download && !isSafariBrowser())
                                                    ? (!this.state.show_progress_bar
                                                        ? <img loading='lazy' src={images['download.svg']} alt='download' style={{ width: '1.8em' }} onClick={() => this.downloadEbook(this.props.course_api_response[0], this.props.course_api_response[1], this.props.data[0], this.props.data[1])}></img>
                                                        : <div style={{ width: '30px', height: '30px' }}>
                                                            <CircularProgressbar value={this.state.download_percent} text={`${Math.round(this.state.download_percent)}%`}
                                                                styles={buildStyles({
                                                                    pathColor: '#a31818',
                                                                    textColor: '#a31818',
                                                                    textSize: '26px',
                                                                })}
                                                            />
                                                        </div>
                                                    )
                                                    : null
                                            : null
                                        }
                                        <span className={styles.ebook_view_option} onClick={() => { this.eBookClickHandler(this.props.data[0]) }}>{this.props.translate('courses.common_btn_txt.view')}</span>
                                    </div>
                                    : <div>
                                        <img className="d-block m-auto" loading='lazy' src={images['lock.svg']} alt='lock-img' onClick={() => { this.props.openCartPage(BASE_URL + `/cart/exam_package/0?ebco_id=${this.props.course_api_response[0]}&l2_id=${getL2IdAndNameFromCOICookie()[0]}`); }}></img>
                                    </div>
                            }
                        </div>
                    </div>
                </Card.Body>
                {this.state.open_pdf_url_pwa
                    ? <PWAOpenPDFELibraryModal hidePWAOpenPDFModal={this.hidePWAOpenPDFModalAndLoader} open_pdf_url_pwa={this.state.open_pdf_url_pwa} />
                    : null
                }
            </Card>
        )
    }
}