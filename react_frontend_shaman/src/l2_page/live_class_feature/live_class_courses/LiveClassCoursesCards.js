import { Component, createRef } from 'react';
import { BASE_URL } from '../../../Constant';
import { Card } from 'react-bootstrap';
import styles from './LiveClassCoursesCards.module.css';
import LiveClassCourseDetails from '../live_class_course_details/LiveClassCourseDetails';

export default class LiveClassCoursesCards extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_modal_course_details_screen: false,
        };
        this.ref_live_class_course_details_screen = createRef();
    }

    liveClassCoursesHandler(course_data) {
        // To show the selected Live class course details
        this.setState({
            show_modal_course_details_screen: true
        }, () => {
            this.ref_live_class_course_details_screen.current.load(course_data);
        });
    }

    render() {
        return (
            <>
                <Card className={styles.live_class_course_cards} onClick={() => { this.liveClassCoursesHandler(this.props.data) }}>
                    <Card.Body style={{ padding: '0.7em', height: '16vh' }}>
                        {!this.props.data[10] && this.props.data[11]
                            ? <span className={styles.free_demo_tag}>Free Demo</span>
                            : null
                        }
                        <div className="row" style={{ height: '100%' }}>
                            <div className={`col-3 ${styles.live_class_course_cards_img_container}`}>
                                <div style={{ height: '100%' }}>
                                    <img className={styles.live_class_course_cards_img} loading='lazy' src={`${BASE_URL}${this.props.data[5]}`} alt='course-img'></img>
                                </div>
                            </div>
                            <div className="col-9 d-flex flex-column justify-content-center" style={{ height: '100%', fontFamily: 'poppins', padding: '0 0.5rem' }}>
                                <span className={styles.live_class_course_name}>{this.props.data[1]}</span>
                                <span className={styles.live_class_course_cards_section}>Available in: {this.props.language_json[parseInt(this.props.data[3])].fullname}</span>
                                <span className={styles.live_class_course_cards_section}>Batch: {new Date(this.props.data[8]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })} to {new Date(this.props.data[9]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                {!this.props.data[10]
                                    ? <div>
                                        {this.props.data[7] !== this.props.data[6] ? <span className={styles.live_class_original_price}><del>{this.props.currency}{Math.ceil(this.props.data[7])}</del></span> : null}
                                        {this.props.data[7] !== this.props.data[6] ? <span className={styles.live_class_discount}>{Math.ceil(((this.props.data[7] - this.props.data[6]) / this.props.data[7]) * 100)}% OFF</span> : null}
                                        <span className={styles.live_class_discount_price}>{this.props.currency}{Math.ceil(this.props.data[6])}</span>
                                    </div>
                                    : null
                                }
                            </div>
                        </div>
                    </Card.Body>
                </Card>
                {this.state.show_modal_course_details_screen
                    ? <LiveClassCourseDetails ref={this.ref_live_class_course_details_screen} language_json={this.props.language_json} currency={this.props.currency} refreshCoursesScreen={this.props.refreshCoursesScreen} username={this.props.username} />
                    : null
                }
            </>
        )
    }
}