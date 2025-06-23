import { Component, createRef } from 'react';
import { Card } from 'react-bootstrap';
import styles from './ProgressList.module.css';
import 'react-circular-progressbar/dist/styles.css';
import { getCourseOrExamKeyword, overflow_multiline_text_style } from '../../Constant';
import totalIcons from './assets/total_test_icons.webp'
import examBanner from './assets/exam_banner.webp'

export class ProgressList extends Component {
    constructor(props) {
        super(props)
        this.state = {
            l3_heading_height: 'unset'                  // This is kept to update the height of L3 heading inside the card
        }
        this.height_reset_in_previous_call = false;     // This is defined to help update the height of heading in the 2nd call of 'componentDidUpdate' as the height initially needs to be reset during the first time when props change
        this.ref_progress_card_container = createRef();
    }

    openTestTab = (l3_id) => {
        this.props.tabSwitch(1, l3_id);
    }

    getSnapshotBeforeUpdate(prev_props) {
        function getL3InsightSignature(data) {
            if (data.length === 0) {
                return null;
            } else {
                return data.map(node => { return String(node[3]) }).join('');
            }
        }
        // Directly return when the props length is 0 as its an irrelevant case for us
        if (this.props.l3_insight.length === 0) return null;
        // Return true when "height_reset_in_previous_call" is true, because the actual height calculation
        // can only be done in the 2nd call, after we had reset the height
        if (this.height_reset_in_previous_call) {
            return true;
        }
        // We need to ensure that props has changed by comparing their signature in order to avoid updating the UI un-necessarily.
        if (getL3InsightSignature(prev_props.l3_insight) !== getL3InsightSignature(this.props.l3_insight)) {
            return true;
        }
        return null;
    }

    componentDidUpdate(_, __, props_changed) {
        // Only when the props are changed, make the height of the progress card heading same to fix the overall height of the cards.
        if (props_changed) {
            if (!this.height_reset_in_previous_call) {
                this.setState({ l3_heading_height: 'unset' });
                this.height_reset_in_previous_call = true;
            } else {
                let card_nodes = this.ref_progress_card_container.current.children;
                if (card_nodes.length > 0) {
                    let max_height = Math.max(...Array.from(card_nodes).map((node) => {
                        return node.firstChild.children[1].clientHeight;
                    }));
                    this.setState({ l3_heading_height: max_height });
                }
                this.height_reset_in_previous_call = false;
            }
        }
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={styles.test_series_heading}>{this.props.translate('courses.testseries.title')}</div>
                    <div className={styles.test_series_sub_content}>{this.props.translate('courses.testseries.sub_title_part_1')} {this.props.translate(`courses.course_or_exam_keyword.${getCourseOrExamKeyword(true)}`)} {this.props.translate('courses.testseries.sub_title_part_2')}</div>
                    <div className="row">
                        <div className={`text-center d-flex flex-row flex-nowrap overflow-auto ${styles.progress_card_container}`} ref={this.ref_progress_card_container}>
                            {this.props.l3_insight.map((data, idx) => {
                                return (
                                    <div key={`progress_list${idx}`}>
                                        <Card className={`position-relative ${styles.progress_card}`}>
                                            <img className={`${styles.card_icon}`} src={examBanner} width={41} height={42} alt="icon" />
                                            <div className='d-flex align-items-center' style={{ height: this.state.l3_heading_height, minHeight: '38px' }}>
                                                <div className={styles.progress_cards_heading_container} style={overflow_multiline_text_style}>{data[0]}</div>
                                            </div>
                                            <div className={`${styles.total_tests} d-flex align-items-center justify-content-center`}>
                                                    <img src={totalIcons} width={12} height={14} alt="icon" />
                                                    <span className={styles.total_test_count}>{data[2]}</span>
                                                    <span style={{ marginTop: '1px' }}>{this.props.translate('courses.testseries.tests')}</span>
                                                </div>
                                            <div className={styles.percent_completed}>
                                                <div style={{ margin: '3px 0px' }}><b>{Math.ceil(data[1] * 100 / data[2])}%</b> {this.props.translate('courses.testseries.completed')}</div>
                                                <div>
                                                    <div style={{ backgroundColor: '#efc9c1' }}>
                                                        <div style={{ width: `${data[1] * 100 / data[2]}%`, height: '2px', backgroundColor: 'rgb(189, 18, 45)' }}></div>
                                                    </div>
                                                </div>
                                            </div>
                                            <button onClick={() => this.openTestTab(data[3])} style={{ display: data[1] === 0 ? 'block' : 'none' }} className={styles.start_button}> {this.props.translate('courses.testseries.start_btn_txt')} </button>
                                            <button onClick={() => this.openTestTab(data[3])} style={{ display: data[1] !== 0 ? 'block' : 'none' }} className={styles.start_button}> {this.props.translate('courses.testseries.start_resume_txt')} </button>
                                        </Card>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default ProgressList