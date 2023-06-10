import { Component, createRef } from 'react';
import { BASE_URL, egAPICall } from '../../../Constant';
import { Card } from 'react-bootstrap';
import lock from '../../../assests/lock.svg';
import pdf from './asset/pdf.svg';
import styles from './ELibraryListScreenBase.module.css';
import CartPage from '../../cart_page/cart_page';
import { Loader } from '../../../general_components/loader/Loader';
import ErrorHandling from '../../../general_components/ErrorHandling';

export default class ELibraryListScreenBase extends Component {
    constructor(props) {
        super(props);

        this.state = {
            iframe_url_cart_page: null,
            api_call_data_loading: false,
            ebook_url: null,
            show_api_call_error_msg: null
        };
        this.ref_cart_page = createRef();
    }

    errorStateHandler = (error_msg = null, return_error_msg = false) => {
        // It will either set/reset the error message state or return the error message based on the arguments it received.
        if (return_error_msg) { return this.state.show_api_call_error_msg; }
        this.setState({ show_api_call_error_msg: error_msg });
    }

    async eBookClickHandler(dropbox_ebook_file_id, is_ebook_free) {
        // If ebook is free or user purchased the package then will open the e-book pdf
        if (is_ebook_free || this.props.elibrary_course_api_response[7]) {
            this.setState({ api_call_data_loading: true });
            let opt_req_parameters = {
                data: {
                    'action': 'get_ebook_course_selected_ebook_open_url',
                    'course_id': this.props.elibrary_course_api_response[0],
                    'dropbox_ebook_file_id': dropbox_ebook_file_id
                },
                method: 'POST'
            };
            // API call for pdf url
            let url = '/api/v1/android/generic_handler';
            let resp = await egAPICall(url, null, null, opt_req_parameters);
            if (resp.status) {
                this.setState({
                    ebook_url: resp.result.data
                }, () => {
                    // Add a global function which Swift can call when passing control to React
                    window.eBookViewClose = (valid_pdf) => {
                        if (!valid_pdf) {
                            // Show the error message if pdf is invalid
                            this.errorStateHandler("Invalid PDF");
                        }
                        this.setState({ api_call_data_loading: false });
                    };
                    // Sending msg to Swift to open pdf
                    let msg_wv = {
                        'wv_action': 'open_ebook_pdf',
                        'wv_data': this.state.ebook_url
                    }
                    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                });
            } else {
                this.errorStateHandler(resp.msg);
                this.setState({ api_call_data_loading: false });
            }
        } else {
            // Show the cart page if course not purchased
            this.setState({
                iframe_url_cart_page: BASE_URL + `/cart/exam_package/0?ebco_id=${this.props.elibrary_course_api_response[0]}`
            }, () => {
                this.ref_cart_page.current.cartPageToggleModal();
            });
        }
    }

    refreshELibraryListScreen = () => {
        // It will refresh the api after course purchase.
        this.setState({ api_call_data_loading: true });
        this.props.refreshParentResponseState(() => {
            this.setState({ api_call_data_loading: false });
        });
    }

    render() {
        return (
            <div className="row">
                {this.state.api_call_data_loading
                    ? <Loader />
                    : null
                }
                {this.props.elibrary_course_api_response.length > 0
                    ? <div className="col-12">
                        <img src={`${BASE_URL}${this.props.elibrary_course_api_response[3]}`} className={styles.elibrary_list_banner} alt="course banner" />
                        <div style={{ margin: '3.5% 3%' }}>
                            {this.props.elibrary_course_api_response[6].map((data) => {
                                return (
                                    <Card className={styles.elibrary_list_card} key={data[0]} onClick={() => { this.eBookClickHandler(data[0], data[2]) }}>
                                        <Card.Body style={{ padding: '0rem' }}>
                                            <div className="row" >
                                                <div className={`col-2  ${styles.ebook_pdf_img_container}`}>
                                                    <img className={`text-center ${styles.ebook_pdf_img}`} loading='lazy' src={pdf} alt='pdf-img'></img>
                                                </div>
                                                <div className="col-8" style={{ margin: 'auto 0' }}>
                                                    <div className="row">
                                                        <span className={`col-12 ${styles.ebook_name}`}>{data[1]}</span>
                                                    </div>
                                                </div>
                                                <div className="col-2" style={{ margin: 'auto 0' }}>
                                                    <div className="row">
                                                        {data[2] || this.props.elibrary_course_api_response[7]
                                                            ? <span className={`col-12 ${styles.ebook_view_option}`}>View</span>
                                                            : <img loading='lazy' src={lock} alt='lock-img'></img>
                                                        }
                                                    </div>
                                                </div>
                                            </div>
                                        </Card.Body>
                                    </Card>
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