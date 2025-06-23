import { Component } from 'react';
import styles from './ELibraryCourseCards.module.css';
import pdfIcon from './assets/pdf_icon.svg'
import CardImages from '../../general_components/CardImage.js';
import { BASE_URL, overflow_multiline_text_style } from '../../Constant';
import ShowParentOrListScreenModal from '../../general_components/ShowParentOrListScreen.js';

export default class ELibraryCourseCards extends Component {
    /*
        This class is defined to show the e-library course cards.
        Props received by this class-
        1. elibrary_courses_data- DS of this prop is different for signle and multiple courses. 
            (a)- DS of 'elibrary_courses_data' in case of one course-
                0 - course_id
                1 - course name
                2 - course logo mobile
                3 - total ebooks
                4 - course logo desktop
                5 - original price
                6 - current price
                7 - is_course_purchased
                8 - is_free
    */

    constructor(props) {
        super(props);

        this.state = {
            show_next_modal: false
        }
        this.elibrary_course_id = null;
    }

    toggleNextModal = (elibrary_course_id) => {
        // Avoid api call if same elibrary course opened twice consecutively
        if (this.elibrary_course_id === elibrary_course_id) {
            this.setState({
                show_next_modal: true
            });
            return;
        }
        this.elibrary_course_id = elibrary_course_id;
        this.props.updateELibraryCourseDataInState(elibrary_course_id, () => {
            this.setState({
                show_next_modal: true
            });
        });
    }

    render() {
        return (
            <>
                {this.props.elibrary_courses_data !== null
                    ? <div className='mb-3'>
                        <div className='row'>
                            <div className='col-12'>
                                <div className={styles.course_heading}>{this.props.translate('courses.elibrary.title')}</div>
                                <div className={styles.course_sub_heading}>{this.props.translate('courses.elibrary.sub_title')}</div>
                            </div>
                        </div>
                        <div className={`row ${styles.ebook_cards_container}`} style={{ minHeight: '170px'}}>
                            {this.props.elibrary_courses_data.map((data) => {
                                return (
                                    <div className={`col-5 col-sm-4 col-md-3 d-flex align-items-stretch p-1`} key={data[0]} onClick={() => this.toggleNextModal(data[0])}>
                                        <div className={`d-flex align-items-center w-100  ${styles.ebook_bg_image}`}>
                                            <div className='row h-100' style={{ width: '90%' }}>
                                                <div className={`col-12 d-flex flex-column align-items-center h-100 ${styles.card_data_container}`}>
                                                    <div className={`text-center ${styles.card_banner_conatiner}`}>
                                                        <CardImages image_src={`${BASE_URL}${data[2]}`} />
                                                    </div>
                                                    <div className='d-flex align-items-center justify-content-center' style={{ minHeight: '40px', margin: '12px 3px 0' }}>
                                                        <div className={styles.ebook_course_name} style={overflow_multiline_text_style}>{data[1]}</div>
                                                    </div>
                                                    <div className={`${styles.total_pdfs} d-flex align-items-center justify-content-center`}>
                                                        <img className={styles.pdf_icon} src={pdfIcon} width={10} height={12} loading='lazy' alt="icon" />
                                                        <span className={styles.total_pdf_count}>{data[3]}</span>
                                                        <span className={styles.pdf_heading}>{data[3] > 1 ? this.props.translate('courses.elibrary.pdfs') : this.props.translate('courses.elibrary.pdf')}</span>
                                                    </div>
                                                    <div className={styles.view_course_btn}>{this.props.translate('courses.common_btn_txt.view_course')}</div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                    : null
                }
                {this.state.show_next_modal
                    ? <ShowParentOrListScreenModal translate={this.props.translate} app_language={this.props.app_language} l2_id={this.props.l2_id} paymentSuccessCallback={this.props.paymentSuccessCallback} course_api_response={this.props.elibrary_course_api_response} hideModal={() => this.setState({ show_next_modal: false })} />
                    : null
                }
            </>
        )
    }
}