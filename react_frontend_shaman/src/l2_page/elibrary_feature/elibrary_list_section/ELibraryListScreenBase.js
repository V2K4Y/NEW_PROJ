import { Component, createRef } from 'react';
import { BASE_URL } from '../../../Constant';
import { Card } from 'react-bootstrap';
import lock from '../../../assests/lock.svg';
import pdf from './asset/pdf.svg';
import styles from './ELibraryListScreenBase.module.css';
import CartPage from '../../cart_page/cart_page';
import { Loader } from '../../../general_components/loader/Loader';

export default class ELibraryListScreenBase extends Component {
    constructor(props) {
        super(props);

        this.state = {
            iframe_url_cart_page: null,
            show_loader_refresh_elibrary_list_screen: false
        };
        this.ref_cart_page = createRef();
    }

    async eBookClickHandler(is_ebook_free) {
        // If e-book is not free and also user not purchased the course then will open the cart page.
        if (!is_ebook_free && !this.props.elibrary_course_api_response[7]) {
            this.setState({
                iframe_url_cart_page: BASE_URL + `/cart/exam_package/0?ebco_id=${this.props.elibrary_course_api_response[0]}`
            }, () => {
                this.ref_cart_page.current.cartPageToggleModal();
            });
        }
    }

    refreshELibraryListScreen = () => {
        // It will refresh the api after course purchase.
        this.setState({ show_loader_refresh_elibrary_list_screen: true });
        this.props.refreshParentResponseState(() => {
            this.setState({ show_loader_refresh_elibrary_list_screen: false });
        });
    }

    render() {
        return (
            <div className="row">
                {this.state.show_loader_refresh_elibrary_list_screen
                    ? <Loader />
                    : null
                }
                {this.props.elibrary_course_api_response.length > 0
                    ? <div className="col-12">
                        <img src={`${BASE_URL}${this.props.elibrary_course_api_response[3]}`} className={styles.elibrary_list_banner} alt="course banner" />
                        <div style={{ margin: '3.5% 3%' }}>
                            {this.props.elibrary_course_api_response[6].map((data) => {
                                return (
                                    <Card className={styles.elibrary_list_card} key={data[0]} onClick={() => { this.eBookClickHandler(data[2]) }}>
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
            </div>
        )
    }
}