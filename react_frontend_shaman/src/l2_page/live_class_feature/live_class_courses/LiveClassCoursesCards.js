import { Component } from 'react';
import { BASE_URL, getParamValueOrPathNameFromMwebURL, overflow_multiline_text_style, removeAllQueryParameterFromURL, addCommaInPrice } from '../../../Constant';
import { Card } from 'react-bootstrap';
import styles from './LiveClassCoursesCards.module.css';
import LiveClassCourseDetails from '../live_class_course_details/LiveClassCourseDetails';
import CardImages from '../../../general_components/CardImage';

export default class LiveClassCoursesCards extends Component {
    constructor(props) {
        super(props);

        this.state = {
            live_class_course_data: null
        };
    }

    componentDidMount() {
        // This code is written to check whether we need to open the list screen or not. This case implies that user navigates here from homepage.
        const course_id = getParamValueOrPathNameFromMwebURL('lcco_id');
        if (course_id !== null) {
            if (`${this.props.data[0]}` === course_id) {
                this.setState({ live_class_course_data: this.props.data });
                // Removing query parameter from url once consumed so that further flow will not get affect due to the presence of it
                removeAllQueryParameterFromURL();
            }
        }
    }

    render() {
        return (
            <>
                <Card className={styles.live_class_course_cards} onClick={() => { this.setState({ live_class_course_data: this.props.data }) }}>
                    <Card.Body className='position-relative' style={{ padding: '0rem 1rem' }}>
                        {!this.props.data[10] && this.props.data[11]
                            ? <span className={`${styles.free_demo_tag} ${this.props.app_language === 'ar' ? styles.rtl_demo_tag_position : styles.ltr_demo_tag_position}`}>{this.props.translate('courses.live_class.free_demo')}</span>
                            : null
                        }
                        <div className="row align-items-center m-0 w-100 h-100 position-absolute" style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
                            <div className={`col-3 d-flex align-items-center ${styles.live_class_course_cards_img_container}`}>
                                <CardImages image_src={`${BASE_URL}${this.props.data[5]}`} />
                            </div>
                            <div className="col-9 d-flex flex-column justify-content-center" style={{ height: '100%', fontFamily: 'poppins', padding: '0 0.6rem' }}>
                                <span className={styles.live_class_course_name} style={overflow_multiline_text_style}>{this.props.data[1]}</span>
                                <span className={styles.live_class_course_cards_section}>{this.props.translate('courses.live_class.available_in')}: {this.props.language_json[parseInt(this.props.data[3])].fullname}</span>
                                <span className={styles.live_class_course_cards_section}>{this.props.translate('courses.live_class.batch')}: {new Date(this.props.data[8]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })} {this.props.translate('courses.live_class.to')} {new Date(this.props.data[9]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                {!this.props.data[10]
                                    ? <div style={{ fontSize: '0.9em' }}>
                                        {this.props.data[7] !== this.props.data[6] ? <span className={`d-inline-block ${styles.live_class_original_price}`}><del>{addCommaInPrice(this.props.currency, Math.ceil(this.props.data[7]))}</del></span> : null}
                                        {this.props.data[7] !== this.props.data[6] ? <span className={`d-inline-block ${styles.live_class_discount}`}>{Math.ceil(((this.props.data[7] - this.props.data[6]) / this.props.data[7]) * 100)}% {this.props.translate('courses.live_class.off')}</span> : null}
                                        <span className={`d-inline-block ${styles.live_class_discount_price}`}>{addCommaInPrice(this.props.currency, Math.ceil(this.props.data[6]))}</span>
                                    </div>
                                    : null
                                }
                            </div>
                        </div>
                    </Card.Body>
                </Card>
                {this.state.live_class_course_data !== null
                    ? <LiveClassCourseDetails translate={this.props.translate} app_language={this.props.app_language} paymentSuccessCallback={this.props.paymentSuccessCallback} course_data={this.state.live_class_course_data} language_json={this.props.language_json} currency={this.props.currency} username={this.props.username} hideCourseDetailsScreen={() => this.setState({ live_class_course_data: null })}/>
                    : null
                }
            </>
        )
    }
}