import { Component, createRef } from 'react';
import { BASE_URL, banner_styles, egAPICall, importAllImages } from '../../../Constant';
import { Card } from 'react-bootstrap';
import lock from '../../../assests/lock.svg';
import styles from './ELibraryListScreenBase.module.css';
import CartPage from '../../cart_page/cart_page';
import { Loader } from '../../../general_components/loader/Loader';
import ErrorHandling from '../../../general_components/ErrorHandling';
import CardImages from '../../../general_components/CardImage';
import arrow from '../../../assests/video_arrow.svg';

const images = importAllImages(require.context('./asset', false, /\.(gif|jpe?g|svg)$/));

export default class ELibraryListScreenBase extends Component {
    constructor(props) {
        super(props);

        this.state = {
            iframe_url_cart_page: null,
            api_call_data_loading: false,
            show_api_call_error_msg: null,
            downloaded_ebooks_ids: [],
            loader_text: null
        };
        this.ref_cart_page = createRef();
        if (window.eg_new_app_build_version_check !== undefined && window.eg_new_app_build_version_check >= 5) {
            // Only get executed when app is updated.
            this.state.api_call_data_loading = true;
            this.state.downloaded_ebooks_ids = null;
            this.getDownloadedEbooksDataAndRemoveLoader();
        }
    }

    getDownloadedEbooksDataAndRemoveLoader() {
        window.getElibDSData = (data) => {
            let elib_ns_user_default_data = Object.values(JSON.parse(atob(data)));
            // To check whether we have downloaded data or not.
            if (elib_ns_user_default_data.length !== 0) {
                for (let data of elib_ns_user_default_data) {
                    // Retrieving data of selected active course only.
                    if (data['data'][this.props.elibrary_course_api_response[0]] !== undefined) {
                        this.setState({
                            downloaded_ebooks_ids: Object.keys(data['data'][this.props.elibrary_course_api_response[0]]['data']),
                            api_call_data_loading: false
                        });
                        break;
                    } else {
                        // As in case of downloaded data, we only render the component once we retrieve the downloaded ebook ids. So setting state of 'downloaded_ebooks_ids' to '[]' and hiding loader is necessary so that component will get rendered if we don't have downloaded data for that selected active course.
                        this.setState({
                            downloaded_ebooks_ids: [],
                            api_call_data_loading: false
                        });
                    }
                }
            } else {
                // As in case of downloaded data, we only render the component once we retrieve the downloaded ebook ids. So setting state of 'downloaded_ebooks_ids' to '[]' and hiding loader is necessary so that component will get rendered if we don't have downloaded data for that selected active course.
                this.setState({
                    downloaded_ebooks_ids: [],
                    api_call_data_loading: false
                });
            }
        }

        // Get the elibrary data from local storage of app, so that we can get the id of downloaded ebooks.
        let msg_wv = {
            'wv_action': 'get_ns_user_default_key_data',
            'wv_data': JSON.stringify({
                'ns_user_default_key': 'elib_ds',
                'global_function_name': 'getElibDSData'
            })
        }
        window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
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

    refreshELibraryListScreen = () => {
        // It will refresh the api after course purchase.
        this.updateLoaderState(true);
        this.props.refreshParentResponseState(() => {
            this.updateLoaderState(false);
        });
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
            <div className="row">
                {this.state.api_call_data_loading
                    ? <Loader loader_text={this.state.loader_text} />
                    : null
                }
                {this.props.elibrary_course_api_response.length > 0 && this.state.downloaded_ebooks_ids !== null
                    ? <div className="col-12">
                        <div style={banner_styles}>
                            <CardImages image_src={`${BASE_URL}${this.props.elibrary_course_api_response[3]}`} />
                        </div>
                        <div style={{ margin: '3.5% 3%' }}>
                            {this.props.elibrary_course_api_response[6].filter(elib_ds => elib_ds[3] === this.props.folder_id).map((data) => {
                                return (
                                   <ELibraryCard
                                        key={data[0]}
                                        course_api_response={this.props.elibrary_course_api_response}
                                        data={data}
                                        updateLoaderState={this.updateLoaderState}
                                        updateLoaderText={this.updateLoaderText}
                                        errorStateHandler={this.errorStateHandler}
                                        openCartPage={this.openCartPage}
                                        downloaded_ebooks_ids={this.state.downloaded_ebooks_ids}
                                   />
                                )
                            })}
                        </div>
                    </div>
                    : null
                }
                {this.state.iframe_url_cart_page ? <CartPage ref={this.ref_cart_page} iframe_url_cart_page={this.state.iframe_url_cart_page} paymentSuccessCallback={this.refreshELibraryListScreen} /> : null}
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
            (vii) downloaded_ebooks_ids - Ids of downloaded ebooks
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
            download_ebook_api_response: null,
            show_api_call_error_msg: null
        };
    }

    async getEbookData(ebook_file_id, callback, is_downloaded = false, is_video_pdf = false) {
        // To get the url of e-book/video pdf.
        let opt_req_parameters = {};
        if (is_video_pdf) {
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
                    'action': 'get_ebook_course_selected_ebook_open_url',
                    'course_id': this.props.course_api_response[0],
                    'dropbox_ebook_file_id': ebook_file_id
                },
                method: 'POST'
            };
            if (is_downloaded) {
                opt_req_parameters['data']['request_for_download'] = 'download_ebook';
            }
        }
        // API call for pdf url
        let url = '/api/v1/android/generic_handler';
        let resp = await egAPICall(url, null, null, opt_req_parameters);
        if (resp.status) {
            this.setState({
                download_ebook_api_response: resp.result.data
            }, () => {
                callback();
            })
        } else {
            this.props.errorStateHandler(resp.msg);
            this.props.updateLoaderState(false);
        }
    }

    async eBookClickHandler(dropbox_ebook_file_id, is_video_pdf = false) {
        // Open the e-book pdf.
        this.props.updateLoaderState(true);
        await this.getEbookData(dropbox_ebook_file_id, () => {
            // Sending msg to Swift to open pdf
            let msg_wv = {
                'wv_action': 'open_ebook_pdf',
                'wv_data': is_video_pdf ? this.state.download_ebook_api_response.dropbox_temp_link : this.state.download_ebook_api_response
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));

            // Add a global function which Swift can call when passing control to React
            window.eBookViewClose = (valid_pdf) => {
                if (!valid_pdf) {
                    // Show the error message if pdf is invalid
                    this.props.errorStateHandler("Invalid PDF");
                }
                this.props.updateLoaderState(false);
            };
        }, false, is_video_pdf);
    }

    async downloadEbook(course_id, course_name, item_id, item_name) {
        // Show the loader.
        this.props.updateLoaderState(true);
        // Update download progress percent.
        window.downloadEbookProgress = (progress_percent) => {
            if (progress_percent >= 100) {
                this.props.updateLoaderText(`Downloading Complete`);
                setTimeout(() => {
                    this.props.updateLoaderState(false);
                }, 2400);
            } else {
                // Only update the download progress in UI if diference if greater than 2400 ms. This ensures that progress percent will be shown smoothly rather than updating it again and again, which makes the UI look bad due to continuous transition.
                if (window.last_download_update_call && (new Date()).getTime() - window.last_download_update_call < 2400) {
                    return;
                }
                this.props.updateLoaderText(`Downloading: ${progress_percent}%`);
                window.last_download_update_call = (new Date()).getTime();
            }
        }

        // To show the error.
        window.downloadEbookError = (error_code) => {
            /*
            Meaning of different "error_code":
                1.1: JS error when calling 'downloadedEbookData' function i.e. download success function call.
                1.2: JS error when calling 'downloadEbookProgress' function i.e. download progress function call.
                2: Error in downloading file or in moving dwonloaded file to the location.
                3: Invalid PDF or may be due to network.
            */
            this.props.errorStateHandler(`File download. Error Code ${error_code}`)
            this.props.updateLoaderState(false);
        }

        // Get the e-book url and send message to Swift to download it.
        await this.getEbookData(item_id, () => {
            // Global function which Swift can call with the relevant data of the downloaded e-book.
            window.downloadedEbookData = (elib_ns_user_default, core_data, document_file_path) => {
                const prepareNewNSDefaultDSAndUpdateSwift = (elib_ns_user_default, core_data, document_file_path) => {
                    // Preparing downloaded e-book DS to send it to Swift to store it in UserDefault.
                    /* 
                        DS structure-
                        {
                            l2_id: {
                                date: <Integer>,
                                name: <String>,
                                type: "elibs"
                                data: {
                                    course_id: {
                                        date: <Integer>,
                                        name: <String>,
                                        type: "ebooks"
                                        data: {
                                            ebook_id: [ebook_name, file_path]
                                        }
                                    }
                                }
                            }
                        }
                    */
                    if (!(core_data[0] in elib_ns_user_default)) {
                        elib_ns_user_default[core_data[0]] = {
                            "name": core_data[1],
                            "date": +(new Date()),
                            "type": "elibs",
                            "data": {}
                        };
                    }
                    if (!(core_data[2] in elib_ns_user_default[core_data[0]]["data"])) {
                        elib_ns_user_default[core_data[0]]["data"][core_data[2]] = {
                            "name": core_data[3],
                            "date": +(new Date()),
                            "type": "ebooks",
                            "data": {}
                        }
                    }
                    elib_ns_user_default[core_data[0]]["data"][core_data[2]]["data"][core_data[4]] = [core_data[5], document_file_path];
                    let msg_wv = {
                        'wv_action': 'update_ns_user_default_key_data',
                        'wv_data': `${JSON.stringify({
                            'ns_user_default_data': btoa(JSON.stringify(elib_ns_user_default)),
                            'ns_user_default_key': 'elib_ds'
                        })}`
                    }
                    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                }
                prepareNewNSDefaultDSAndUpdateSwift(JSON.parse(atob(elib_ns_user_default)), JSON.parse(atob(core_data)), document_file_path);
                this.setState({ ebook_download_completed: true });
            };

            /*
             1. Sending data to Swift to download e-book and get data from NS UserDefault.
             2. The item_id format is like 'id:<id>' but as colon(:) is not supported for file name, it gets converted into 'id/<id>' when getting saved.
                But when Swift will find the file to open, it will find with original name i.e. id:<id>. That's why we are replacing the colon(:) from item_id.
            */
            let msg_wv = {
                'wv_action': 'start_download_and_get_ns_user_default_key_data',
                'wv_data': `${JSON.stringify({
                    'core_data': btoa(JSON.stringify([this.state.download_ebook_api_response.l2_id, this.state.download_ebook_api_response.l2_name, course_id, course_name, item_id, item_name])),
                    'item_url': this.state.download_ebook_api_response.dropbox_temp_link,
                    'ns_user_default_key': 'elib_ds',
                    'file_name': `${course_id}-${item_id.replace(':','')}-${Math.floor(10000 + Math.random() * 90000)}.pdf`,
                    'download_success_function': 'downloadedEbookData',
                    'download_progress_function': 'downloadEbookProgress',
                    'download_error_function': 'downloadEbookError'
                })}`
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        }, true);
    }

    render() {
        return (
            <Card className={styles.elibrary_list_card}>
                <Card.Body style={{ padding: '0rem' }}>
                    <div className="row" >
                        <div className={`col-2  ${styles.ebook_pdf_img_container}`}>
                            <div className='d-flex h-100'>
                                <img className='m-auto' style={{ width: '35px' }} loading='lazy' src={images['pdf.svg']} alt='pdf-img'></img>
                            </div>
                        </div>
                        <div className="col-7" style={{ margin: 'auto 0' }}>
                            <div className="row">
                                <span className={`col-12 ${styles.ebook_name}`}>{this.props.data[1]}</span>
                            </div>
                        </div>
                        <div className="col-3 ps-0" style={{ margin: 'auto 0' }}>
                            {this.props.video_pdf
                                ? <img style={{ width: '25px', float: 'right' }} src={arrow} alt='arrow' onClick={() => { this.eBookClickHandler(this.props.data[0], true) }}></img>
                                : this.props.data[2] || this.props.course_api_response[7]
                                    ? <div className='d-flex align-items-center ps-0 pe-0 justify-content-evenly'>
                                        {window.eg_new_app_build_version_check !== undefined && window.eg_new_app_build_version_check >= 5
                                            ? this.state.ebook_download_completed || this.props.downloaded_ebooks_ids.includes(this.props.data[0])
                                                ? <img loading='lazy' src={images['download_completed.svg']} alt='download-completed' style={{ width: '1.8em' }}></img>
                                                : <img loading='lazy' src={images['download.svg']} alt='download' style={{ width: '1.8em' }} onClick={() => this.downloadEbook(this.props.course_api_response[0], this.props.course_api_response[1], this.props.data[0], this.props.data[1])}></img>
                                            : null
                                        }
                                        <span className={styles.ebook_view_option} onClick={() => { this.eBookClickHandler(this.props.data[0]) }}>View</span>
                                    </div>
                                    : <div>
                                        <img className="d-block m-auto" loading='lazy' src={lock} alt='lock-img' onClick={() => { this.props.openCartPage(BASE_URL + `/cart/exam_package/0?ebco_id=${this.props.course_api_response[0]}`); }}></img>
                                    </div>
                            }
                        </div>
                    </div>
                </Card.Body>
            </Card>
        )
    }
}