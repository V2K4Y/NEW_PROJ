import { Component, createRef } from 'react';
import { Card } from 'react-bootstrap';
import styles from './ProgressList.module.css';
import { CircularProgressbar } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';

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
            console.log('getSnapshotBeforeUpdate - Props updated:', prev_props.l3_insight, this.props.l3_insight);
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
                        return node.firstChild.firstChild.clientHeight;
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
                <div className="col-12" >
                    <div className={styles.test_series_heading}> TEST SERIES</div>
                    <div className={styles.test_series_sub_content}>Complete prepration with latest exam pattern</div>
                    <div className="row">
                        <div className={`text-center d-flex flex-row flex-nowrap overflow-auto ${styles.progress_card_container}`} ref={this.ref_progress_card_container}>
                            {this.props.l3_insight.map((data, idx) => {
                                return (
                                    <div key={`progress_list${idx}`}>
                                        <Card className={styles.progress_card}>
                                            <div className={styles.progress_cards_heading_container} style={{ height: this.state.l3_heading_height }}>{data[0]}</div>
                                            <div className={styles.circle_container} style={{ width: 70, height: 70 }}>
                                                <CircularProgressbar value={data[1] * 100 / data[2]} text={`${data[1]}/${data[2]}`} />
                                            </div>
                                            <button onClick={() => this.openTestTab(data[3])} style={{ display: data[1] === 0 ? 'block' : 'none' }} className={styles.start_button}> Start </button>
                                            <button onClick={() => this.openTestTab(data[3])} style={{ display: data[1] !== 0 ? 'block' : 'none' }} className={styles.start_button}> Resume </button>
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