import { Component } from 'react';
import { importAllImages } from '../../../../Constant';
import { Card, Accordion, useAccordionButton } from 'react-bootstrap';
import styles from './LiveClassUnpurchasedCourseScreen.module.css';
import video_arrow from '../../../../assests/video_arrow.svg';
import { AiOutlineCalendar, AiOutlineClockCircle, AiOutlineHourglass, AiFillPlayCircle } from "react-icons/ai";
import image_loader from "../../../video_course_feature/video_list_section/assets/thumbnail_loader.gif";

const images = importAllImages(require.context('../../../live_class_feature/assets', false, /\.(gif|jpe?g|svg)$/));
function CustomToggleAccordionButton({ children, eventKey }) {
    // To customize Accordion button
    const decoratedOnClick = useAccordionButton(eventKey);
    return (
        <button type="button" style={{ width: '100%', border: '0' }} onClick={decoratedOnClick}>
            {children}
        </button>
    );
}

export default class LiveClassUnpurchasedCourseScreen extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_loader_img: true,
            free_live_class_data: [],
            subject_details: [],
            expanded_accordions: []
        };
    }

    updateUnpurchasedCourseData() {
        // Mapping subjects data using subject id
        let subject_details = Object.entries(JSON.parse(this.props.live_class_course_details[2]).subjects);
        subject_details.forEach((data) => {
            const subject_data = this.props.live_class_course_details[11].filter((sub_data) => sub_data[2] === data[0]);
            if (subject_data.length > 0) {
                data.push(subject_data);
            }
        });
        let free_live_class_data = [];
        subject_details.forEach((data) => {
            // Filtering free live class data
            if (data[2] !== undefined) {
                let free_live_class_available = [];
                data[2].forEach(sub_data => {
                    if (sub_data[8]) {
                        free_live_class_available.push(sub_data);
                    }
                });
                if (free_live_class_available.length > 0) {
                    free_live_class_data.push([data[0], data[1], free_live_class_available]);
                }
            }
        });
        this.setState({
            subject_details: subject_details,
            free_live_class_data: free_live_class_data
        }, () => {
            // To show the exapnded accordion button if only 1 subject is present
            if (this.state.subject_details.length === 1) {
                this.setState({ expanded_accordions: [0] });
            }
        });
    }

    toggleAccordionButton(index) {
        // Function to toggle accordion button
        const new_expanded_accordions = [...this.state.expanded_accordions];
        const accordion_index = new_expanded_accordions.indexOf(index);
        if (accordion_index !== -1) {
            // To collapse the item if already expanded
            new_expanded_accordions.splice(accordion_index, 1);
        } else {
            // Expand item if not 
            new_expanded_accordions.push(index);
        }
        this.setState({ expanded_accordions: new_expanded_accordions });
    }

    render() {
        return (
            <>
                {this.props.live_class_course_details[10] !== null
                    ? <Card className={styles.demo_video_card}>
                        <Card.Body style={{ padding: '0rem' }}>
                            <div className="row">
                                <div className={`col-3 ${styles.demo_video_img_container}`}>
                                    <img className={styles.img_loader} loading='lazy' src={image_loader} alt='img-loader' style={{ display: this.state.show_loader_img ? 'block' : 'none' }}></img>
                                    <img className={styles.demo_video_img} loading='lazy' src={this.props.live_class_course_details[10].replace("www.dropbox.com", "dl.dropbox.com")} alt='demo-img' onLoad={() => { this.setState({ show_loader_img: false }) }}></img>
                                </div>
                                <div className="col-7 d-flex flex-column" style={{ margin: 'auto 0' }}>
                                    <span className={`${styles.demo_video_title}`} style={{ fontWeight: '500', fontSize: '0.9em' }}>{JSON.parse(this.props.live_class_course_details[9])[0]}</span>
                                    <span className={`${styles.free_demo_text}`}>Free Demo</span>
                                </div>
                                <div className="col-2 m-auto">
                                    <img style={{ width: '65%' }} src={video_arrow} alt='video-arrow'></img>
                                </div>
                            </div>
                        </Card.Body>
                    </Card>
                    : null
                }
                {this.state.free_live_class_data.length !== 0
                    ? <>
                        <div style={{ marginBottom: '0.8rem', fontWeight: '600', fontFamily: 'poppins' }}>Free Live Classes</div>
                        <div className={` d-flex ${styles.free_live_class_container}`} >
                            {this.state.free_live_class_data.map((data) => {
                                return (
                                    data[2].map((sub_data, sub_idx) => {
                                        return (
                                            <Card className={styles.free_live_class} key={`idx_sub${sub_idx}`}>
                                                <Card.Body className='d-flex align-items-center' style={{ padding: '0rem' }}>
                                                    <div className='d-flex flex-column w-100'>
                                                        <div style={{ fontSize: '0.8rem' }}>Started at <span className={styles.free_live_class_date_time} ><span style={{ backgroundColor: 'rgba(247, 200, 200, 0.75)', padding: '0px 4px' }}>{(new Date(sub_data[1]).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })).split(' ').reverse().join(' ')} </span><span style={{ padding: '0px 4px' }}>{new Date(sub_data[1]).toLocaleString('en-us', { hour: '2-digit', minute: '2-digit', hour12: true })}</span></span></div>
                                                        <div className={styles.free_live_class_subject}>{data[1][0]}</div>
                                                        <div style={{ marginTop: '6px', fontWeight: '600' }}>{sub_data[0]}</div>
                                                        <div className='row' style={{ lineHeight: '1.2', marginTop: '6px' }}>
                                                            <div className='col-9'>
                                                                <div style={{ fontSize: '0.8rem' }}>By {data[1][1]}</div>
                                                                <div><AiOutlineHourglass style={{ marginLeft: '-3px', color: '#9f1d1d' }} /><span style={{ fontSize: '0.8rem', marginLeft: '2px' }}>Duration: {sub_data[3]} mins</span></div>
                                                            </div>
                                                            {sub_data[7]
                                                                ? <div className='col-3 d-flex justify-content-end'>
                                                                    <AiFillPlayCircle style={{ color: 'rgb(182, 34, 34)', fontSize: '2.2rem' }} />
                                                                </div>
                                                                : null
                                                            }
                                                        </div>
                                                    </div>
                                                </Card.Body>
                                            </Card>
                                        )
                                    })
                                )
                            })}
                        </div>
                    </>
                    : null
                }
                {this.state.subject_details.length !== 0
                    ? <>
                        <div style={{ marginBottom: '0.8rem', fontWeight: '600', fontFamily: 'poppins' }}>Subjects</div>
                        <Accordion defaultActiveKey={this.state.subject_details.length === 1 ? '0' : ''} alwaysOpen={this.state.subject_details.length === 1 ? false : true}>
                            {this.state.subject_details.map((data, idx) => {
                                return (
                                    <Card key={data[0]} style={{ marginBottom: '0.8em', boxShadow: '1.5px 1.5px 6px 0px rgba(0, 0, 0, 0.1)', border: '0px' }}>
                                        <Card.Header className={styles.custom_accordion_card_header} style={{ padding: '0rem' }}>
                                            <CustomToggleAccordionButton eventKey={`${idx}`}>
                                                <div className='row' style={{ lineHeight: '1.4' }} onClick={() => { this.toggleAccordionButton(idx) }}>
                                                    <div className='col-6 d-flex flex-column align-items-start'>
                                                        <span style={{ fontWeight: '600' }}>{data[1][0]}</span>
                                                        <span style={{ fontSize: '0.9em' }}>By {data[1][1]}</span>
                                                    </div>
                                                    {data[2] !== undefined
                                                        ? <div className='col-6 d-flex justify-content-end'>
                                                            {!this.state.expanded_accordions.includes(idx)
                                                                ? <img src={images['plus_circle.svg']} loading='lazy' alt='expand' />
                                                                : <img src={images['minus_circle.svg']} loading='lazy' alt='collapse' />
                                                            }
                                                        </div>
                                                        : null
                                                    }
                                                </div>
                                            </CustomToggleAccordionButton>
                                        </Card.Header>
                                        {data[2] !== undefined && data[2].map((sub_data, sub_ind) => {
                                            return (
                                                <Accordion.Collapse eventKey={`${idx}`} key={`idx_sub${sub_ind}`}>
                                                    <Card.Body key={`idx_sub${sub_ind}`} style={{ backgroundColor: sub_ind % 2 === 0 ? "color(srgb 0.835 0.8225 0.8225 / 0.2)" : "white", borderRadius: '0px', boxShadow: '0px 0px 0px 0px', padding: '0.5rem 0.7rem' }}>
                                                        <div className='row'>
                                                            <div className='col-1'><span style={{ display: 'inline-block' }}>{`${sub_ind + 1}.`}</span></div>
                                                            <div className='col-11'>
                                                                <div style={{ fontWeight: '500' }}>{sub_data[0]}</div>
                                                                <div>
                                                                    <AiOutlineCalendar className={styles.live_class_icons} /> <span className={styles.live_class_icons_text}> {new Date(sub_data[1]).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })} | </span>
                                                                    <AiOutlineClockCircle className={styles.live_class_icons} /><span className={styles.live_class_icons_text}> {new Date(sub_data[1]).toLocaleString('en-us', { hour: '2-digit', minute: '2-digit', hour12: true })} | </span>
                                                                    <AiOutlineHourglass className={styles.live_class_icons} /><span className={styles.live_class_icons_text}> {sub_data[3]} mins</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </Card.Body>
                                                </Accordion.Collapse>
                                            )
                                        })}
                                    </Card>
                                )
                            })}
                        </Accordion>
                    </>
                    : null
                }
            </>
        )
    }
}